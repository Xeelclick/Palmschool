# Super Admin Setup

The app's security rules decide who's a Super Admin by reading the **role** field
on the user's Firestore profile (`users/<uid>.role == 'SUPER_ADMIN'`). There are
**no custom claims** to set — you just need one user document with that role.

## How to create the Super Admin (5 min)

1. Deploy the app (or run locally).
2. **Sign up** normally as a Director (or any role) with the email you want to be the admin.
3. Open the **Firebase console** → Firestore → `users` collection.
4. Find your user document (it has your `uid` and email).
5. **Edit** the document and set:
   - `role`: `SUPER_ADMIN`
   - `status`: `APPROVED`
6. Save. Sign out and sign back in — you'll now have the **admin** dashboard.

> Tip: If you want a fresh admin account, you can also create the `users/<uid>`
> document manually with `role: "SUPER_ADMIN"`. The `uid` must match a real
> Firebase Auth user.

## Notes
- Only this one account needs the role; everyone else signs up through the app.
- Don't share this account's credentials.
- The `Partner` and `Director` dashboards still require admin approval (status `PENDING`).
