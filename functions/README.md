# Firebase Functions

`updateComplaintStatus` is an optional callable function that verifies the caller is signed in and has a document at `admins/{uid}` before changing a complaint. The web app currently updates status directly through Firestore, where `firestore.rules` restricts updates to administrator accounts and the status, note, timestamp, and history fields.

Deploy from the repository root after installing the Firebase CLI, signing in, selecting the existing Firebase project, and enabling Cloud Functions billing:

```sh
firebase deploy --only functions,firestore:rules --project <your-project-id>
```

Review `firestore.rules` against any rules currently configured in the Firebase console before deploying: deployment replaces them.

The Firebase web config in `index.html` remains public by design. Do not put service-account keys or other private credentials in browser code; Cloud Functions use their managed runtime credentials.
