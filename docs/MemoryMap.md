# Memory Map
Last updated: 30 November 2026

## What memory Map is

Memory Map is a personal map for saving places, photos and memories.

It is separate from Explorer / Info Map. The two maps have different purposes and work independently.

Explorer / Info Map is used to discover places and explore information about them.

Memory Map is used to save personal memories connected to locations.

A memory can represent a place, a moment, a day out or anything else worth remembering.

The map is not intended to be a complete travel guide or a database of places. Its main purpose is to keep personal memories organised and easy to find again.

## How the map works

Each memory is its own record with its own permanent ID and map marker.

A memory can contain:
- Title
- Geographical location
- Date and time
- Photos
- Photo captions
- Selected hero photo
- Multiple notes
- Historical weather information
- Optional visit assignment

Memories do not need to belong to a visit. They can exist independently and can be assigned to a visit later.

The map displays the memories as individual markers.

Selecting a marker opens the memory popup. It does not open the editor automatically. Editing is done using the Edit Memory button.


## Visits

Visits are used to group related memories.

For example, a day in the Smokies could contain several memories from different locations.

Each memory remains independent. The visit only groups them together.

A visit can be:
- Created
- Renamed
- Deleted
- Selected to highlight its memories

Memories can be assigned to a visit when editing them. The assignment is saved when Save changes is pressed.

Deleting a visit does not delete its memories. They become unassigned.

Selecting a visit highlights all markers belonging to it. Selecting an individual memory selects its visit group when it belongs to one. An unassigned memory can be selected on its own.

Selecting another visit changes the highlighted group. Deselecting returns the markers to their normal appearance.


## Timeline

The timeline is the main way to navigate through memories.

It provides quick filters:
- All time
- Today
- This week
- This month
- Last month
- This year
- Visits

Memories are also organised into years and months.

Selecting a memory from the timeline moves the map to its location and opens its popup.

The selected marker receives a temporary highlight.


## Photos

A memory can contain multiple photos.

Photos are stored as separate records linked to the memory.

The user can:
- Add photos
- Add captions
- Delete photos
- Choose which photo is used as the hero photo.

The hero photo is displayed at the top of the memory popup.

If no hero photo has been selected, the first available photo is used.

The same photo editing functionality is available on desktop and mobile.


## Notes

A memory can contain multiple notes.

Notes are separate entries, rather than one text field that gets overwritten each time.

This allows additional thoughts and reflections to be added later without losing earlier notes.

Notes can be edited and added through the memory editor.


## Historical weather

Memory Map can save historical weather information for the memory's location and date.

Weather information is retrieved using Open-Meteo.

The information is saved with the memory rather than fetched every time the popup is opened.

The popup can display:
- Weather icon
- Temperature
- Weather description

Weather lookup is part of memory creation. 


## Memory popup

The popup displays the main information about a memory.

Its current contents include:
- Hero photo
- Memory title
- Date and time
- Weather, when available
- Visit, when assigned
- Location label, when available
- Additional photos and captions
- Notes
- Technical coordinates, in an expandable section

The popup also has an Edit Memory button.

The popup is available on desktop and mobile.


## Editing memories

Memories can be edited after they have been created.

The editor supports changes to memory information, photos, notes and visit assignment.

Changes are saved using the Save changes button.

The desktop editor and mobile editor support the main editing features, including photo selection, notes and visit assignment.


## Desktop and Mobile

Memory Map has separate desktop and mobile implementations.

Main components:
- src/map/memory/hooks/MemoryMapDesktop.tsx
- src/map/memory/hooks/MemoryMapMobile.tsx

The two implementations share the same memory data and service layer.

The interface is designed with mobile use in mind, but desktop supports the same main functionality.


## Technical structureMain files

### Main files
**Map shell**
- src/pages/MemoryMapShell.tsx

This is the main Memory Map shell. It connects the map, memory data, markers, selection and editing.

**Desktop and mobile**
- src/map/memory/hooks/MemoryMapDesktop.tsx
- src/map/memory/hooks/MemoryMapMobile.tsx

These contain the desktop and mobile interfaces.

**Styles**
- src/map/memory/ui/desktop/memory-map-desktop.css
- src/map/memory/ui/mobile/memory-map-mobile.css
- src/map/memory/ui/memory-map.css

**Data types**
- src/map/memory/data/types.ts

Contains the TypeScript definitions for memories, visits, notes, photos, locations, weather and synchronisation metadata.

**Memory service**
- src/map/memory/data/memoryService.ts

Contains the service operations used by Memory Map.

**Database**
- src/map/memory/data/memoryDatabase.ts

Handles local database operations.

**Popup**
- src/map/memory/ui/MemoryPopup.tsx

Displays the selected memory and its information.

### Shared map infrastructure

Memory Map uses the shared map infrastructure in src/map/.

This includes:
- useBaseMapInitialize
- useBaseMapStyle
- useBaseMapCamera
- useBaseMapEvents
- StyleManager

Memory Map uses this infrastructure without changing the existing Explorer / Info Map implementation.


## Local storage

The current implementation uses IndexedDB for local data storage.

The memory service and database handle the local memory records.

This supports the local-first approach: memories are saved locally rather than depending on a cloud connection for every operation.

The data model already includes some synchronisation-related fields and types. However, the complete cloud synchronisation system is not yet implemented.


## Decisions about the relationship with Info Map

Memory Map is intentionally independent of Explorer / Info Map.

Considered adding automatic place matching and linking memories to places already known by Info Map. Decided not to implement this.

The available place information is inconsistent. Some places have descriptions, websites and addresses, while others have very little information.

Adding the feature would also introduce dependencies between the two map systems.

It is simpler to keep the maps separate.

If additional information is useful for a particular memory, it can be added manually through the editor on desktop.

Memory Map should not duplicate the place-information features of Explorer / Info Map.


## Current status

The following functionality is implemented and tested:

- Memory creation
- Individual memory markers
- Memory popup
- Memory editing
- Desktop and mobile interfaces
- Multiple photos
- Photo captions and deletion
- Hero photo selection
- Multiple notes
- Visit creation, renaming and deletion
- Memory assignment to visits
- Visit marker highlighting
- Timeline quick filters
- Year and month archive
- Timeline selection and map navigation
- Historical weather lookup and display
- Location selection using the map crosshair

Memory Map is considered complete at its current stage.


## Future work: 
**cloud storage and synchronisation**

Cloud storage and synchronisation are planned as a separate development phase.

The current plan is:

Supabase for authentication and PostgreSQL.

Cloudflare R2 for private photo storage.

A Cloudflare Worker for secure photo uploads.

IndexedDB for local-first operation and the offline work queue.

The aim is to allow memories to remain usable without an internet connection and synchronise them when a connection becomes available.

The synchronisation system still needs to be implemented and tested.

Until then, local IndexedDB storage is not a substitute for a backup.

**Delte a memory**
Add the ability to delete an individual memory safely, including handling its associated photos and notes. Update: soft deletion is implemented, recoverable deletion is secured in memoryDatabase.ts by deletedAt. Recovery UI not yet build