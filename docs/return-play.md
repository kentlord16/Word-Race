# Word Tower playtest 4

The [NYT Games listing](https://apps.apple.com/us/app/nyt-games-wordle-crossword/id307569751) describes following friends’ daily scores across games. [Apple’s Game Center guidance](https://developer.apple.com/design/human-interface-guidelines/game-center) suggests recurring boards to give players fresh chances to lead. [Words With Friends 2](https://zyngasupport.helpshift.com/hc/en/63-words-with-friends-2/faq/12718-what-are-daily-goals/) rewards short daily goals. This playtest adapts those ideas using the existing puzzles, local saves and links.

## What to try

1. **Change one letter.** With an empty draft, tap a previous guess on the tile you want to change. A single keystroke replaces the selected letter. On a keyboard, Up copies the last guess and selects the first misplaced or absent letter. Left and Right move the selection. GO checks the word. Repeated guesses cost nothing.
2. **Finish a set.** Earn a gem for a word solved in up to three guesses without using Letter, Sweep or Extra on that word. Three distinct words in finished rounds earn 25 coins once each day. A normal loss counts. Quitting a race early, giving up a climb or playing a local duel contributes no gems. The in-round counter previews progress. The reward settles alongside the rest of the round.
3. **Swap daily links.** Add a nickname while sharing a single daily result. On the other device, accept the challenge or, after playing, open Friends and paste the link. Tap a timed Race entry to compare the two runs, scrub through the graph and share the matchup. The picture calls the opponent “Friend”. A paired recap remains a picture of both results.
4. **Try an older link.** A score without splits gets a place on the board. The game offers a replay only with timing data. A second link with the same score and valid splits upgrades the entry. Fewer guesses on solved words break ties. Exact ties share a place.

The board holds up to 24 named entries per mode on this device, separate from online Race posts. Scores are unverified. A name shared by two players occupies one place. The board resets at the player’s local day boundary. A local score link carries no answer words. Testers need access to the deployment hosting that link. Use Pass & play for an in-person match on one phone.

## Check the next playtest

| Question | What to observe |
| --- | --- |
| Does the edit shortcut help? | Watch a player one letter away. Check whether they find the shortcut without help, change the correct tile and keep control of GO. |
| Do gems encourage another round? | Compare second-round starts and completions after a round ending at two gems. Also look for more abandoned rounds and for changes in power-up use. |
| Is sharing useful? | With two test devices, record whether a friend actually opens a link, plays, compares and sends a score back. A copied link alone cannot establish this. |
| Does anyone come back? | Check day-one and day-seven return rates once each group has had time to return. Keep the store gallery test separate and compare the same acquisition channels. |

No new tracking service was enabled. Use observed playtests or consented beta data for these checks. The automated suite exercises mechanics and recovery. It cannot establish chart position or retention.

## Art and maintenance

The illustrated sources in `src/art` were generated with Higgsfield in two batches and encoded as local WebPs. The environments are `sky`, `valley` and `circuit`. The cutouts are `hero`, `racer`, `buddy`, `buddy-cheer`, `buddy-sad` and `chest-star`. Keep these files when rebuilding the other Blender icons. The small HUD car, launcher icons and tiny power-up symbols retain their simplified silhouettes. The share renderer paints the actual score data on top of the illustration.

Run `scripts/play-input-check.cjs` and `scripts/race-check.cjs` against a local development server. Run the Race script once with competition off and once using its local test service. Check the real iOS and Android share sheets before release.

---

# Word Tower playtest 3

The goal is to see whether someone can learn the game, enjoy a second round and have a reason to come back tomorrow. A Top 100 position is an ambition. This playtest measures no population outcomes.

## What changed and why

| Question | Evidence and design choice | What to observe |
| --- | --- | --- |
| Can someone start without asking for help? | [Apple’s game onboarding guidance](https://developer.apple.com/app-store/onboarding-for-games/) recommends learning through play. The optional starter fills an editable guess. Only GO spends a turn. A paid City climb survives a reload. | Ask a first-time player to make a guess and explain one clue. Check what happens if they close the game halfway through. |
| Can a player tell when they are about to take the lead? | [Nintendo’s time trials](https://www.nintendo.com/jp/ichikara/aabpa/index_en.html) use a previous run as a rival. The Race track lights a checkpoint for each solve. The short countdown appears only when the opponent has timed splits and the player is tied. | Can a player name the target and the leader without pausing? Legacy targets without split times stay still. The pace car is labeled. |
| Does a missed word have value tomorrow? | [Karpicke and Roediger](https://pubmed.ncbi.nlm.nih.gov/18276894/) studied vocabulary retrieval. [Cepeda and colleagues](https://pubmed.ncbi.nlm.nih.gov/16719566/) found that useful spacing depends on the intended recall delay. Word Rescue starts with an anagram and returns as a recall puzzle. Gaps of 1, 3 and 7 days are a design hypothesis. | Try a remembered word, an incorrect answer, a reveal and a late return. Previous marks stay earned. No review is required to play. |
| Is the next reward understandable? | [Goal-gradient research](https://business.columbia.edu/faculty/research/goal-gradient-hypothesis-resurrected-purchase-acceleration-illusionary-goal) examined reward programs. Its relevance here is a hypothesis. The City map shows actual stars needed and a replay that can help. | Ask whether the player can tell why the level was suggested, which stars they can still win and when the next chest opens. |
| Is progress meaningful after a break? | [Duolingo describes testing flexible streaks](https://blog.duolingo.com/how-duolingo-streak-builds-habit/). [NYT Games](https://apps.apple.com/us/app/id307569751) puts personal history alongside daily games. Our stamp album keeps its progress. The Race calendar distinguishes a recorded zero from a missed day. | Check after a skipped day. Compare the monthly number of recorded races, average and best against the save. |
| Is spending understandable? | [Apple’s review guidelines](https://developer.apple.com/app-store/review/guidelines/) address paid randomized items. The Shop now shows a fixed pair of cosmetic items, credits everything already owned, and displays the balance after confirmation. | Ask players to predict the price, resulting balance and equipped items before they confirm. Cancel, buy once, then reopen the same set. Earned surprise drops remain separate. |

## What would count as progress

1. **Store discovery.** [Apple describes search](https://developer.apple.com/app-store/discoverability/) in terms of relevance and customer behavior. It does not give us chart weights. Keep the same name, icon and subtitle for the first screenshot test. In [Product Page Optimization](https://developer.apple.com/help/app-store-connect-analytics/acquisition/product-page-optimization/), compare the real climb, live Race and tower finish against the same order with only the third picture swapped for the daily share card. Use the same locale and release. Choose the primary metric, minimum useful lift and test duration before launch. Review estimated conversion, lift and uncertainty. Keep the original when evidence is inconclusive.
2. **First visit.** Compare installations assigned to City and Daily at first open. Check the proportion finishing at least one round and the proportion starting a second fresh round in that visit. Exclude resumed starts from the count of new games. Keep people who leave without playing in the denominator. Report actual route separately because players can switch modes.
3. **Repeat play.** Check [Apple’s Day 1 and Day 7 retention](https://developer.apple.com/help/app-store-connect-analytics/engagement/app-retention/) on cohorts old enough to return. Apple’s reporting and the game’s local experiment cover different populations and cannot be joined by installation here. A controlled beta with consent would be needed to measure individual variants across devices. Check crashes, early exits, unintentional skips and reports of lost lives alongside returns.
4. **Release decision.** A conversion gain alone cannot tell us if players enjoyed the game. Before submitting, test on physical phones and tablets, including offline play, native sharing, interrupted audio, assistive technology, purchases and restore. Finalize support and privacy contacts, launch build settings and regional rating answers. Re-record the preview video or leave it out. Do not schedule store events until the event links work.

No new analytics service, ads, store products or public audience were enabled. The event buffer is local. The optional race service accepts player-initiated entries. The sample screenshots use a test profile, a prior personal run and the built-in pace car.
