param(
    [switch]$Check
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$source = @'
using System;
using System.Globalization;
using System.Linq;
using System.Speech.Recognition;
using System.Threading;

public static class VoiceDocSpeechListener
{
    private static readonly object OutputLock = new object();

    private static void Send(string type, string value = null, double? confidence = null)
    {
        string message = "{\"type\":\"" + Escape(type) + "\"";
        if (value != null)
        {
            if (type == "error")
                message = "{\"type\":\"error\",\"message\":\"" + Escape(value) + "\"";
            else
                message += ",\"text\":\"" + Escape(value) + "\"";
        }
        if (confidence.HasValue)
            message += ",\"confidence\":" + confidence.Value.ToString(CultureInfo.InvariantCulture);
        message += "}";
        lock (OutputLock)
        {
            Console.WriteLine(message);
            Console.Out.Flush();
        }
    }

    private static string Escape(string value)
    {
        return value.Replace("\\", "\\\\")
            .Replace("\"", "\\\"")
            .Replace("\r", "\\r")
            .Replace("\n", "\\n");
    }

    private static string NumberWords(int number)
    {
        string[] small = {
            "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
            "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
            "seventeen", "eighteen", "nineteen"
        };
        string[] tens = {
            "", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"
        };

        if (number < 20)
            return small[number];
        if (number < 100)
        {
            int remainder = number % 10;
            return tens[number / 10] + (remainder == 0 ? "" : " " + small[remainder]);
        }

        int rest = number % 100;
        return small[number / 100] + " hundred"
            + (rest == 0 ? "" : " " + NumberWords(rest));
    }

    private static SpeechRecognitionEngine CreateEngine()
    {
        RecognizerInfo recognizer = SpeechRecognitionEngine.InstalledRecognizers()
            .FirstOrDefault(item => item.Culture.Name.Equals("en-US", StringComparison.OrdinalIgnoreCase))
            ?? SpeechRecognitionEngine.InstalledRecognizers()
                .FirstOrDefault(item => item.Culture.TwoLetterISOLanguageName == "en");

        if (recognizer == null)
        {
            throw new InvalidOperationException(
                "No English offline speech recognizer is installed. Install English speech recognition in Windows Settings.");
        }

        string[] commands = {
            "next", "next page", "go next page", "go to next page", "go forward", "forward",
            "previous", "previous page", "go previous page", "go to previous page",
            "prior", "prior page", "back", "go back",
            "zoom in", "increase zoom", "larger",
            "zoom out", "decrease zoom", "smaller",
            "fit to width", "fit to height"
        };

        var commandGrammar = new GrammarBuilder(new Choices(commands));
        commandGrammar.Culture = recognizer.Culture;

        var pageNumbers = new Choices();
        for (int page = 1; page <= 999; page++)
        {
            pageNumbers.Add(page.ToString(CultureInfo.InvariantCulture));
            pageNumbers.Add(NumberWords(page));
        }

        var engine = new SpeechRecognitionEngine(recognizer);
        engine.LoadGrammar(new Grammar(commandGrammar));

        var searchGrammar = new GrammarBuilder();
        searchGrammar.Culture = recognizer.Culture;
        searchGrammar.Append(new Choices("search", "search for"));
        searchGrammar.AppendDictation();
        var pageGrammar = new GrammarBuilder();
        pageGrammar.Culture = recognizer.Culture;
        pageGrammar.Append(new Choices("go to page", "jump to page", "page", "go to", "page number", "page no", "go to page number", "go to page no"));
        pageGrammar.Append(pageNumbers);
        engine.LoadGrammar(new Grammar(pageGrammar));
        var relativePageGrammar = new GrammarBuilder();
        relativePageGrammar.Culture = recognizer.Culture;
        relativePageGrammar.Append(new Choices("next page", "previous page"));
        relativePageGrammar.Append(pageNumbers);
        engine.LoadGrammar(new Grammar(relativePageGrammar));
        engine.LoadGrammar(new Grammar(searchGrammar));
        return engine;
    }

    public static int Check()
    {
        try
        {
            using (SpeechRecognitionEngine engine = CreateEngine())
                Send("ready");
            return 0;
        }
        catch (Exception error)
        {
            Send("error", error.Message);
            return 1;
        }
    }

    public static int Run()
    {
        SpeechRecognitionEngine engine = null;
        var completed = new ManualResetEvent(false);
        try
        {
            engine = CreateEngine();
            engine.SetInputToDefaultAudioDevice();

            engine.SpeechRecognized += (sender, eventArgs) =>
            {
                Send("result", eventArgs.Result.Text, eventArgs.Result.Confidence);
            };
            engine.SpeechHypothesized += (sender, eventArgs) =>
            {
                Send("interim", eventArgs.Result.Text, eventArgs.Result.Confidence);
            };
            engine.SpeechRecognitionRejected += (sender, eventArgs) => Send("no-match");
            engine.RecognizeCompleted += (sender, eventArgs) =>
            {
                if (eventArgs.Error != null)
                    Send("error", eventArgs.Error.Message);
                Send("stopped");
                completed.Set();
            };

            engine.RecognizeAsync(RecognizeMode.Multiple);
            Send("ready");
            completed.WaitOne();
            return 0;
        }
        catch (Exception error)
        {
            Send("error", error.Message);
            return 1;
        }
        finally
        {
            if (engine != null)
                engine.Dispose();
            completed.Dispose();
        }
    }
}
'@

try {
    Add-Type -AssemblyName System.Speech
    Add-Type -TypeDefinition $source -ReferencedAssemblies "System.Speech"
    if ($Check) {
        [VoiceDocSpeechListener]::Check() | Out-Null
    } else {
        [VoiceDocSpeechListener]::Run() | Out-Null
    }
} catch {
    $message = $_.Exception.Message
    [Console]::Out.WriteLine((@{ type = "error"; message = $message } | ConvertTo-Json -Compress))
    exit 1
}
