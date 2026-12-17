# App links: challenge links that open the app

Today a challenge or gift link always opens the web game, even for friends who have the app. With
**Universal Links** (iPhone) and **App Links** (Android), the same link opens the installed app straight
into the challenge, and still opens the web game for everyone else. That makes every shared challenge a
smoother way back into the app, which matters for retention.

The app side is done: `initAppLinks` in `src/native.ts` reads any link to the game's site (or the
`wordtower://` scheme) that opens the app and starts its challenge or gift. What's left needs a domain,
because both systems check a file at the root of the domain the links point to (GitHub Pages at
`kentlord16.github.io/Word-Race/` can't host it: the root belongs to the account's own Pages site).

## Steps (after buying a domain, e.g. wordtower.app)

1. **Point the domain at the site.** GitHub → repo Settings → Pages → Custom domain, then the DNS records
   GitHub shows. Tick "Enforce HTTPS". Set `SITE_URL` in `src/config.ts` to `https://<domain>/`.
2. **Publish the two association files.** Copy `docs/app-links/apple-app-site-association` and
   `docs/app-links/assetlinks.json` into `public/.well-known/` and fill them in:
   - `TEAMID`: your Apple Team ID (developer.apple.com → Membership). `app.wordtower` is the bundle ID;
     change it if you picked another.
   - `PLAY_APP_SIGNING_SHA256`: Play Console → your app → Test and release → App integrity → App signing
     key certificate → SHA-256. (Add your upload key's fingerprint too if you test sideloaded builds.)
   The deploy workflow uploads `dist/` as-is (`upload-pages-artifact@v3` keeps dot-folders; on a newer
   version, check it still does), so `.well-known/` is served. Check both open in a browser:
   `https://<domain>/.well-known/apple-app-site-association` and `.../assetlinks.json`.
3. **iPhone:** Xcode → App target → Signing & Capabilities → + Capability → Associated Domains →
   add `applinks:<domain>`. (Xcode writes it into `ios/App/App/App.entitlements`.)
4. **Android:** in `android/app/src/main/AndroidManifest.xml`, inside the `MainActivity` `<activity>`, add:

   ```xml
   <intent-filter android:autoVerify="true">
       <action android:name="android.intent.action.VIEW" />
       <category android:name="android.intent.category.DEFAULT" />
       <category android:name="android.intent.category.BROWSABLE" />
       <data android:scheme="https" android:host="<domain>" />
   </intent-filter>
   ```
5. **Test on real phones:** paste a challenge link into Notes or Messages and tap it. It should open the app
   on the challenge card. (Typing the link into Safari's address bar opens the website: that's normal.)
   Android: `adb shell pm verify-app-links --re-verify app.wordtower`, then
   `adb shell pm get-app-links app.wordtower` should say `verified`.
