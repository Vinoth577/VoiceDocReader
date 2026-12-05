TASK: refactor the entire project architexture



PROBLEM :

* the current system just reading the pages and its content from the page, and its not supporting the voice instructions.

for example :

&#x09;saying the page no 1, that should detect and go to the page no 1, instead its just reading the content only



STEP:

* so first read the all docs in the project dir
* then read the eniter codes 
* map all coded to the according logics
* then find the problem why this happening
* then create the plan.md for new system(arcitecture) migration

WHAT WE NEED :

* need toggle button for auto-on when open, and toggle button for manual on-off
* the app should follow the users instruction not just reading , here are the some importatant instrcutions:

&#x09;- next-page

&#x09;- prev-page

&#x09;- go-to <PAGE\_NO>

&#x09;- search <WORD> (search the word by voice)

&#x09;- zoom-in and zoom-out

&#x09;- fit-to-page (needs two commands ,for fit-width and fit-height)



* this is are the important core features , others will be add later. so for now just implement this only.





before start the implementations , for plan deatialy and write as plan md 

once done ,I will review it and conform the plan , so u can start buil/refactor

when implementations steps come, u  have to ask the clarifications questions before start, dont do anything with ur own assumption, 

once u fully clarified , then build the complete software 

at each milestone report the changes in handoff md. keep this compact as possible without context bloating.  


## Implementation status

The migration phases 2–5 are implemented in the current workspace. See `handoff.md` for the compact milestone log. Phase 5 source-level checks and documentation updates are complete; Windows and Linux GUI/microphone acceptance walkthroughs still require those native environments.
