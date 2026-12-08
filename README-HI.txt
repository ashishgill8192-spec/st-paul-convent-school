ST. PAUL CONVENT SCHOOL — MOBILE SETUP GUIDE

IMPORTANT
- This package is a website + private admin panel starter. It is NOT live until uploaded and configured.
- No Firebase billing upgrade is needed for Firestore/Auth within free quotas. Do NOT enable Blaze or add a card.
- Cloudinary is used for photos, not Firebase Storage.
- Never put Firebase service-account private keys or Cloudinary API secrets in website files.

1) Upload files
Upload every file in this folder (not the ZIP itself) into the root of your GitHub repository:
index.html, style.css, firebase-config.js, site.js, admin.html, admin.js
You may also upload firestore.rules and this guide. Commit directly to main.

2) Publish website with GitHub Pages
Repository > Settings > Pages > Build and deployment:
Source: Deploy from a branch
Branch: main
Folder: /(root)
Save. Wait for GitHub Pages to publish. Site URL will be:
https://ashishgill8192-spec.github.io/st-paul-convent-school/
Admin URL:
https://ashishgill8192-spec.github.io/st-paul-convent-school/admin.html

3) Firebase Auth authorized domain
Firebase Console > Authentication > Settings > Authorized domains > Add domain:
ashishgill8192-spec.github.io
Keep existing domains. Do not add the https:// prefix or path.

4) Firestore rules
Firebase Console > Firestore Database > Rules.
Replace rules with the contents of firestore.rules and Publish.
The rules allow public reading of notices/gallery but only the supplied admin UID can write.

5) Cloudinary unsigned preset
Cloudinary Console > Settings > Upload > Upload presets > Add upload preset.
Set Signing Mode to Unsigned. Save and copy the preset name.
In admin.js replace PASTE_UNSIGNED_PRESET_NAME_HERE with that preset name.
Do not copy API Secret into admin.js. Cloudinary cloud name is already set as lp8251sr.
After editing admin.js in GitHub, commit the change.

6) Admin sign-in
Use the Firebase Authentication Email/Password account you already created.
The account must have UID:
NgCYxYpuhYhsuu9Nb7rz4GpMRwr1
Only that account is authorized to publish/delete notices and gallery entries.

7) Test
Open public site URL. Then open /admin.html and sign in.
If login fails, verify Authorized domains and the Firebase Auth email/password account.
If notices fail, check Firestore rules and that Firestore database exists.

PHOTO DELETION NOTE
"Remove from website" deletes the gallery record from Firestore so the photo disappears from the website. It does not delete the original Cloudinary asset. Permanent Cloudinary deletion needs a server-side authenticated process; never expose an API secret in browser code.

School contact: 8192087415
Principal: Mrs. S. Gill
