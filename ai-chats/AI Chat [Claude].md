share

Review and make sure the zip alignes 100% with the project file and look for any unusual/missing things

I’ll unpack the zip and check it against each requirement in the project brief.

Ran 11 commands, read 3 files, read a page

It isn’t 100% aligned yet. The app is solid, but the submission is incomplete. Your bundled data matches FileSure’s o!cial file, all 30 tests pass, and lint and build are clean. The deadline is tomorrow, Thursday 31 December, 11:59 pm IST.

## Missing (required)

- ai-chats/ holds only a placeholder README, and without real chats the project isn’t reviewed. Export every one, including this chat, and the Arena ones if you used it (your checklist mentions an Arena preview).

- There’s no live link; the README still has a placeholder.

- The zip has no .git folder and I saw no repository link, so I couldn’t confirm the code is pushed.

- The video is also required. I saw none in the zip, which is fine if you’re uploading it separately.

## Bugs I reproduced

- A very long company name stretches the phone page to 1,784px wide on a 390px screen.

- A negative first-year revenue shows growth of “-1.0×”, which is meaningless.

- “As reported” view says FY 2024-25 revenue grew “+12521.8%” without warning that this comes from the suspect FY 2023-24 figure.

- The text says “a 8.5% margin”.

- On phones, the header shows only “Inspect JSON”; the other three links disappear.

## Data findings to fix

- Shareholders: the page says the rise from 2 to 5 is unexplained. It overlooks the 15,000-share allotment (S1077) in February 2019, which could explain it.

- Loan: you flag “repaid before registered”, but miss a clue. S1190’s ID sits between filings from December 2022 and October 2023, so its 2019 date may be a typo,


possibly for 2023. Present that as an inference.

The other problems I spotted are handled: mixed units, the duplicate row, date formats, the revised accounts, the missing year, the FY 2023-24 unit error and the late filing.

## Design against “understood in a minute”

- The page is about 17,000px tall on a phone, roughly 20 screens.

- The “One-minute read” box says nothing about the company. Replace it with the story: rapid growth, losses in FY17 and FY20, a director change in 2020, and a gap in FY21.

- Wording such as “Canonical unit: Integer INR”, “authoritative Accounts” and “Try an empty paste, invalid JSON” is written for developers or testers, not business owners.

## Unusual files

- The folder and package name say “filesture”, not “filesure”. Fix this before naming the repo.

- Delete them; dist/ doesn’t need to be there either. .venv/ , __MACOSX/ and .github/modernize/ are clutter in a React project.

- docs/ASSIGNMENT.md copies FileSure’s brief. I’d remove it from a public repo.

- The docs refer to DESIGN_PROPOSAL.md , which isn’t in the zip.

What I’d do first: push and deploy, export the chats, fix the summary box and the bugs, then record the video so it shows the final version. The shareholder and overflow fixes would also make honest “what the AI got wrong” examples, if AI wrote that code.

I haven’t changed your files. Do you want me to make the code fixes?

fix all the issues

Renaming the folder and package to filesure-story

I’ll make the fixes in a clean copy, then re-run the tests and the browser checks.

Ran 9 commands, read a file, shared files

I fixed the code and docs problems from my review in filesure-story.zip . All 32 tests pass (including 2 new ones), lint and build are clean, and the pages I checked no longer scroll sideways.

## App fixes

- Long company names now fit on a phone.


- Growth shows “—” when the first year’s revenue is zero or negative.

- “As reported” now warns that the huge FY 2024-25 jump rests on a suspect figure.

- All header links show on phones, and the “a 8.5%” grammar is fixed.

- The “One-minute read” box now tells the company’s story: growth, loss years, director changes and the missing year.

- The shareholder check now mentions the share allotment, and the loan check notes the possible wrong year, labelled as an inference.

- I replaced the developer and tester wording I’d flagged in the summary and upload areas.

## Shorter page

The phone page went from about 17,000px to 11,000px. That’s still long, roughly 13 screens. To get there I removed the revenue and profit boxes from the story cards (the chart and text already give the figures), and tucked the evidence and filing ledger behind tap-to-open sections.

## Cleanup

I renamed “filesture” to “filesure”, removed the clutter folders, dist/ and the copied brief, and dropped the references to the missing design file.

## Still yours to do, before tomorrow 11:59 pm IST

- 1. Unzip, run npm ci and npm run dev , and click through it yourself.

- 2. Push to a public GitHub repo, then set Settings → Pages → Source to GitHub Actions.

- 3. Put the live link in README.md .

- 4. Export every AI chat into ai-chats/ , including this one, and push again.

- 5. Record the video.

Look closely at the changes before recording, since you may be asked to explain them. The shareholder miss and the long-name overflow are real examples of bugs found on review and fixed, so describe them that way if the original code came from AI.

Filesure story

ZIP

is this complete zip file? the earliar zip file was 47 mb but u gave me of 83kb

I’ll compare the two zips file by file to confirm nothing is missing.


Ran a command

Yes, it’s complete as source code. It’s small because I left out downloaded packages and generated files.

| Left out Size inside your Why it isn’t needed old zip |
| --- |
| node_modules/ 41.7 MB npm ci downloads it again |
| .venv/ 4.2 MB A Python environment, which this |
| React app doesn’t use |
| dist/ 89 KB npm run build recreates it |
| __MACOSX/ and 14 KB Mac and editor tool leftovers |
| .github/modernize/ |

Sizes are compressed, in decimal units.

I compared the remaining project files by name, and the only one missing is docs/ASSIGNMENT.md , the copy of FileSure’s brief that I removed on purpose. The source code, tests, package-lock.json , the deploy workflow in

.github/workflows/ and the ai-chats/ folder are all there.

To run it, unzip it, open a terminal in filesure-story and use Node 22:

```
npm ci
npm test
npm run dev
```

npm ci needs an internet connection. Don’t add node_modules/ to GitHub; your .gitignore already excludes it.


make sure this box aligned with other box like 1st image

Comparing the card heights across the screenshots

I’ll restack the data-check cards like your year cards, and make cards in the same row end at the same height.

Ran 2 commands, read 2 files, shared files

I’ve aligned the boxes in the updated filesure-story.zip . I read “this box” as your data-check boxes (third screenshot), and also evened up the year cards.

- Data-check boxes: “Show evidence” and “How we handled it” are now stacked in one column like your first screenshot, instead of side by side. The source line sits at the bottom under a divider.

- Year cards and data-check boxes: on a wide screen, two boxes in the same row now have the same height, with their bottom labels lined up.

- Phones: the boxes stay in a single column, with no sideways scrolling in my check.

FY 2024-25 and box 09 still sit alone on the left because there are nine of each. Some shorter boxes also have blank space in the middle, which comes from matching their neighbour’s height.

All 32 tests pass, and lint and build are clean. Unzip the new file over a fresh folder, then run npm ci and npm run dev . If you meant a di*erent box, send a screenshot with it circled.

- Filesure story ZIP
