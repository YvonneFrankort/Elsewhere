# Memory Map – Offline Storage, Synchronisation and Data Safety

## Purpose

Memory Map is a personal archive of memories, photographs, locations, visits and notes. The information may be important and difficult or impossible to recreate.

The storage system must therefore prioritise data safety and reliability over convenience or implementation speed.

The app must remain usable when there is no internet connection, including during trips in remote areas. It must also support moving to a new phone or computer without losing memories.

## 1. Offline-first operation

The app must work without an internet connection after it has been loaded and installed at least once.

The following operations must work offline:

- Open Memory Map.
- Create and edit memories.
- Save locations and timestamps.
- Add and edit notes.
- Create, rename and delete visits.
- Assign memories to visits.
- Add, view and organise photographs.
- View existing memories, notes, visits and photographs.
- Delete memories using the existing recoverable deletion system.

Saving locally must happen immediately. It must not wait for a server response.

The app must also be able to close and reopen without an internet connection. Unsynchronised changes must remain available.

A service worker must cache the app and the resources required to start it offline.

## 2. Local storage on each device

Each device has its own local database using IndexedDB.

For example:

- A phone has its own local Memory Map data.
- A laptop has its own local Memory Map data.
- Both devices synchronise with the same cloud account.

The devices are independent copies. Neither device depends on the other to work.

The local database must contain the information needed to use Memory Map offline, including original photo files and pending changes.

Local data must remain available when cloud synchronisation is unavailable.

## 3. Cloud synchronisation

Supabase is used for authentication, memory data, visits, notes, photo metadata and synchronisation.

Cloudflare R2 is used for original photograph files.

Synchronisation must work in both directions:

- Phone to cloud.
- Laptop to cloud.
- Cloud to phone.
- Cloud to laptop.

The app should synchronise automatically when a connection becomes available.

It must also provide a way to retry synchronisation manually.

Failed operations must remain in the local queue. They must never be silently discarded.

The system must handle interrupted uploads, repeated requests and conflicting edits without silently losing data or creating duplicate memories.

A photo must not be marked as synchronised until its cloud upload has been verified.

## 4. Supabase Free plan

The initial implementation will use Supabase Free to keep running costs low.

The system must assume that the Supabase project can pause unexpectedly, particularly during periods of low use.

If Supabase is paused or unavailable:

- Memory Map must continue working locally.
- New memories and photographs must still be saved.
- Pending changes must remain on the device.
- The app must not require the user to reactivate Supabase during a trip.
- Synchronisation must resume when the cloud service becomes available again.

The app should be designed so that upgrading to Supabase Pro later does not require changing the basic storage architecture.

Supabase Free must not be treated as the only backup.

## 5. Account security

The app requires proper user authentication.

Requirements:

- Secure sign-in and sign-out.
- Password recovery.
- Private user data.
- Database access rules that prevent one account from accessing another account's records.
- Private photograph storage.
- Secure authorisation for photo uploads and access.
- Server secrets must never be exposed in browser code.
- Consider two-factor authentication.

An already authenticated device must remain usable offline.

The app must not require a live connection to Supabase every time it opens.

Local data must be associated with the correct account. Signing out or changing accounts must not accidentally expose another account's local memories.

## 6. Replacing a phone or computer

Devices will eventually be replaced, lost or damaged.

The storage system must support transferring the complete Memory Map archive to a new device.

A new device should be able to:

1. Install and open Memory Map.
2. Sign in to the correct account.
3. Download the cloud-synchronised memories, visits, notes and photo metadata.
4. Download the original photographs from R2.
5. Rebuild its local IndexedDB database.
6. Continue using Memory Map offline.

If the cloud is unavailable, the user must be able to restore from an independent export archive instead.

The old device must not be required for the new device to work, provided a complete cloud copy or independent archive exists.

## 7. Independent export and backup

Cloud synchronisation is not the same as a backup.

A synchronised deletion or corrupted record could otherwise affect every device.

Memory Map must provide a complete export archive containing:

- All memories and their permanent IDs.
- Locations and timestamps.
- Visits and memory assignments.
- All notes.
- Photograph metadata.
- Original photograph files.
- Cover-photo selection.
- Historical weather information.
- Relevant deletion and recovery information.

The archive should use a documented format with a manifest so that it can be checked and restored.

The user must be able to save the archive outside the app, for example on a computer or external drive.

Exports must be independent of Supabase and R2.

The system should support regular backups and make it clear when the last successful backup was created.

## 8. Recoverable deletion

The existing soft-delete system should be preserved.

Deleting a memory must not immediately erase its associated notes or original photograph files.

The system should retain enough information to restore:

- The memory.
- Its notes.
- Its photographs.
- Its cover-photo selection.
- Its visit assignment.

Permanent deletion, if introduced later, must be a separate deliberate operation.

## 9. Sync status

The user must be able to understand where each memory and photograph is stored.

The app should distinguish between:

- Saved locally.
- Waiting to synchronise.
- Synchronised with the cloud.
- Synchronisation failed.

A memory must not be described as safely backed up merely because it exists in IndexedDB.

Cloud synchronisation is only complete when the relevant memory data and associated photographs have been verified.

The app should also show when the last successful synchronisation and independent export took place.

## 10. Required testing

Before considering the storage system complete, test the following:

- Create memories with no internet connection.
- Add photographs while offline.
- Close and reopen the app while offline.
- Use the app for several days without internet access.
- Interrupt an upload and verify that it retries.
- Allow Supabase to become unavailable and verify that local use continues.
- Restore synchronisation after reconnecting.
- Use the same account on a phone and laptop.
- Edit the same memory on two devices and test conflict handling.
- Replace a phone and restore the complete archive on the new device.
- Restore from an independent export without relying on Supabase.
- Verify that deleting a memory does not destroy its recoverable photographs or notes.

## 11. Technical direction

The planned services are:

| Part | Technology | Purpose |
|---|---|---|
| Local database | IndexedDB | Offline memories and pending changes |
| App hosting | Cloudflare Pages | Make the app available online |
| Authentication and database | Supabase | Accounts and cloud data |
| Photograph storage | Cloudflare R2 | Original photographs |
| Secure upload handling | Cloudflare Worker | Authorised access to R2 |
| Offline app support | Service worker | Cache app resources |
| Independent backup | Export archive | Recovery and device replacement |

## Main principle

Memory Map must not depend on the availability of the internet, Supabase or a particular device to protect the user's memories.

The local copy, cloud copy and independent export serve different purposes. All three are needed for a reliable personal archive.