# Teacher Access Setup

The Teacher App is published at:
https://ashishgill8192-spec.github.io/st-paul-convent-school/teacher-app/

The Admin Panel now links to the Teacher App. Both use the existing Firebase project configured in firebase-config.js. No Cloudflare reconnection is required.

## One-time Firebase setup

1. Open Firebase Console for project st-paul-convent-school-1.
2. In Authentication > Sign-in method, ensure Email/Password is enabled.
3. In Authentication > Users, create one account for each teacher using a school-issued email and a temporary password. Give each teacher their own account; do not share the Admin login.
4. Open Firestore Database > Data. Create a collection named teachers.
5. For each teacher, create a document whose document ID is exactly that teacher's Firebase Authentication UID.
6. Add these fields:
   - teacherName: string, for example "Teena"
   - active: boolean, true
   - assignedClasses: array of strings, using the exact className values already stored in the students collection, e.g. ["NC", "LKG", "UKG"]
7. In Firestore Database > Rules, publish the contents of firestore.rules from this repository.

## How teacher permissions work

- Teachers can sign in only when their teachers/{uid} profile exists and active is true.
- Teachers can read student records only for classes in assignedClasses.
- Teachers can mark attendance only for their assigned classes.
- Teachers can read school notices, exams and results.
- Only the existing Admin UID can create or change teacher profiles, publish notices, or create/change exams and results.

## Important

The code has been committed to GitHub, but Firestore rules must be published in Firebase Console and teacher Authentication accounts plus teacher profile documents must be created before teacher login will work. Creating a Firebase Authentication user from the browser Admin Panel would require privileged server-side code, so this setup intentionally does not expose an Admin password or service-account key in the website.
