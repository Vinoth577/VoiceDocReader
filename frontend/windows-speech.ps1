param(
    [switch]$Check
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$source = @'
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Speech.Recognition;
using System.Threading;

public static class VoiceDocSpeechListener
{
    private static readonly object OutputLock = new object();

    private static void Send(string type, string value = null)
    {
        string message = "{\"type\":\"" + Escape(type) + "\"";
        if (value != null)
        {
            message += ",\"text\":\"" + Escape(value) + "\"";
            if (type == "error")
            {
                message = "{\"type\":\"error\",\"message\":\"" + Escape(value) + "\"";
            }
        }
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

    private static string NumberWords(int number, bool useAnd = false)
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
        {
            return small[number];
        }
        if (number < 100)
        {
            int remainder = number % 10;
            return tens[number / 10] + (remainder == 0 ? "" : " " + small[remainder]);
        }

        int rest = number % 100;
        string connector = useAnd ? " and " : " ";
        return small[number / 100] + " hundred"
            + (rest == 0 ? "" : connector + NumberWords(rest, useAnd));
    }

    private static void AddPageForms(Choices choices, int page, string words)
    {
        string[] numberForms = {
            page.ToString(CultureInfo.InvariantCulture),
            words
        };
        foreach (string number in numberForms)
        {
            choices.Add(number);
            choices.Add("page " + number);
            choices.Add("go to page " + number);
            choices.Add("jump to page " + number);
        }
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

        var choices = new Choices();
        string[] commands = {
            "next", "next page", "go next page", "go to next page", "go forward", "forward",
            "previous", "previous page", "go previous page", "go to previous page",
            "prior", "prior page", "back", "go back"
        };

        foreach (string command in commands)
        {
            choices.Add(command);
        }

        for (int page = 1; page <= 999; page++)
        {
            AddPageForms(choices, page, NumberWords(page));
            string numberWordsWithAnd = NumberWords(page, true);
            if (numberWordsWithAnd != NumberWords(page))
            {
                AddPageForms(choices, page, numberWordsWithAnd);
            }
        }

        var builder = new GrammarBuilder(choices);
        builder.Culture = recognizer.Culture;
        var engine = new SpeechRecognitionEngine(recognizer);
        engine.LoadGrammar(new Grammar(builder));
        return engine;
    }

    public static int Check()
    {
        try
        {
            using (SpeechRecognitionEngine engine = CreateEngine())
            {
                Send("ready");
            }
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
        bool recognized = false;

        try
        {
            engine = CreateEngine();
            engine.SetInputToDefaultAudioDevice();
            engine.SpeechRecognized += (sender, eventArgs) =>
            {
                if (eventArgs.Result.Confidence >= 0.35)
                {
                    recognized = true;
                    Send("result", eventArgs.Result.Text);
                }
            };
            engine.RecognizeCompleted += (sender, eventArgs) =>
            {
                if (eventArgs.Error != null)
                {
                    Send("error", eventArgs.Error.Message);
                }
                else if (!recognized && !eventArgs.Cancelled)
                {
                    Send("no-match");
                }

                Send("stopped");
                completed.Set();
            };

            Send("ready");
            engine.RecognizeAsync(RecognizeMode.Single);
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
            {
                engine.Dispose();
            }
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
    $message = $_.Exception.Message.Replace("\", "\\").Replace('"', '\"')
    [Console]::Out.WriteLine("{`"type`":`"error`",`"message`":`"$message`"}")
    exit 1
}
