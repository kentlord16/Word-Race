# Home Screen and Lock Screen widget (iPhone)

A widget puts the daily streak and today's tower on the Home Screen and Lock Screen: a flame and the streak,
the tower's seven bricks filling as you climb, "Top it for a streak prize", and the last week as dots. Players
who add a widget see the habit every time they unlock their phone, and Apple likes to feature games that have
one.

The game side is done: `src/widget.ts` writes a small summary whenever the streak or today's climb changes, and
`ios/App/App/HomeWidget.swift` hands it to the widget through a shared App Group. The widget itself is
written (`ios/App/widget-source/WordTowerWidget.swift`: small and medium Home Screen sizes, circular and
rectangular Lock Screen sizes); it works out the day on its own, so after midnight it shows the new tower
without the app being opened. What's left is adding the widget target in Xcode, which takes a few minutes.

## Add the widget target (Xcode, once)

1. `npx cap open ios`, then **File → New → Target… → Widget Extension**. Product name **WordTowerWidget**.
   Untick "Include Live Activity", "Include Control" and "Include Configuration App Intent". Finish
   (Activate the scheme if asked).
2. In the new **WordTowerWidget** group, delete every `.swift` file Xcode made (Move to Trash). Drag
   `ios/App/widget-source/WordTowerWidget.swift` into the group; in the dialog tick **only** the
   WordTowerWidget target (not App), and leave "Copy items" unticked so the file stays in `widget-source/`.
3. Select the **WordTowerWidget** target → General → Minimum Deployments: **iOS 17.0** (the app itself still
   runs on iOS 16; the widget just isn't offered there).
4. **App Groups**, on both targets: select the **App** target → Signing & Capabilities → + Capability →
   App Groups → + → `group.app.wordtower`. Do the same on the **WordTowerWidget** target with the same group.
   (If your bundle id isn't `app.wordtower`, use `group.<your bundle id>` and change `appGroup` in both
   `App/HomeWidget.swift` and `widget-source/WordTowerWidget.swift` to match.)
5. Run the app on a phone, play a little, go to the Home Screen, long-press → Edit → Add Widget → Word Tower.
   Try the Lock Screen too (long-press the Lock Screen → Customize).

## Store listing

Once it's in, add a line to the description ("Home Screen and Lock Screen widgets keep your streak in
sight") and consider a screenshot of the widget on a Home Screen. Mention it in What's New for the update that
adds it.
