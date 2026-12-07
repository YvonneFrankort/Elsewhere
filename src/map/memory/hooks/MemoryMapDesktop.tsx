import React, { useEffect, useState } from "react";
import type mapboxgl from "mapbox-gl";
import "../ui/desktop/memory-map-desktop.css"

import type {
  Memory,
  MemoryNote,
  MemoryPhoto,
  Visit,
} from "../data/types";

import type {
  UpdateMemoryInput,
} from "../data/memoryService";

interface MemoryPhotoView {
  photo: MemoryPhoto;
  imageUrl: string | null;
}

interface MemoryEditorProps {
  memories: Memory[];
  visits: Visit[];
  selectedMemory: Memory | null;
  notes: MemoryNote[];
  photos: MemoryPhotoView[];
  editorLoading: boolean;
  editorSaving: boolean;
  editorError: string | null;
  handleCreateVisit: () => Promise<void>;
  handleRenameVisit: () => Promise<void>;
  handleDeleteVisit: (visitId: string) => Promise<void>;
  newVisitTitle: string;
  setNewVisitTitle: (value: string) => void;
  editingVisitId: string | null;
  setEditingVisitId: (value: string | null) => void;
  editingVisitTitle: string;
  setEditingVisitTitle: (value: string) => void;
  onSelectMemory: (memory: Memory | null) => void;
  onSelectVisit: (visitId: string) => void;
  selectedVisitId: string | null;
  onCreateMemory: (title: string) => Promise<void>;
  onSaveMemory: (changes: UpdateMemoryInput) => Promise<void>;
  onCreateVisitFromEditor: (title: string) => Promise<string>;
  onAddNote: (content: string) => Promise<void>;
  onUpdateNote: (noteId: string, content: string) => Promise<void>;
  onAddPhotos: (files: File[]) => Promise<void>;
  onUpdatePhoto: (photoId: string, caption: string) => Promise<void>;
  onDeletePhoto: (photoId: string) => Promise<void>;
  onCloseEditor: () => void;
  onDeleteMemory: () => Promise<void>;
}

interface MemoryMapDesktopProps extends MemoryEditorProps {
  style: string;
  setStyle: (style: string) => void;
  query: string;
  setQuery: (query: string) => void;
  mapRef: React.MutableRefObject<mapboxgl.Map | null>;
  handleSearch: () => void;
  onBack: () => void;
  pendingLocation?: {
    longitude: number;
    latitude: number;
  } | null;
  onCancelCreateMemory?: () => void;
  filteredMemories: Memory[];
  timelineFilter: "all" | "today" | "week" | "month" | "lastMonth" | "year";
  setTimelineFilter: (
    filter: "all" | "today" | "week" | "month" | "lastMonth" | "year"
  ) => void;
  memoryArchive: {
    year: number;
    months: number[];
  }[];
  selectedArchiveYear: number | null;
  selectedArchiveMonth: number | null;
  setSelectedArchiveYear: (year: number | null) => void;
  setSelectedArchiveMonth: (month: number | null) => void;
  onCreateVisitFromEditor: (title: string) => Promise<string>;
}

interface SegmentedOption {
  label: string;
  value: string;
}

interface SegmentedProps {
  value: string;
  onChange: (value: string) => void;
  options: SegmentedOption[];
}

function Segmented({ value, onChange, options }: SegmentedProps) {
  return (
    <div className="segmented">
      {options.map((option) => (
        <button
          key={option.value}
          className={value === option.value ? "active" : ""}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const toDateTimeLocal = (value: string) => {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16);
};

function MemoryMapDesktop({
  style,
  setStyle,
  query,
  setQuery,
  mapRef,
  handleSearch,
  onBack,
  memories,
  visits,
  selectedMemory,
  notes,
  photos,
  editorLoading,
  editorSaving,
  editorError,
  onSelectMemory,
  onSelectVisit,
  selectedVisitId: activeSelectedVisitId,
  onCreateMemory,
  onSaveMemory,
  onDeleteMemory,
  onAddNote,
  onUpdateNote,
  onAddPhotos,
  onUpdatePhoto,
  onDeletePhoto,
  onCloseEditor,
  pendingLocation,
  onCancelCreateMemory,
  filteredMemories,
  timelineFilter,
  setTimelineFilter,
  memoryArchive,
  selectedArchiveYear,
  selectedArchiveMonth,
  setSelectedArchiveYear,
  setSelectedArchiveMonth,
  handleCreateVisit,
  handleRenameVisit,
  handleDeleteVisit,
  newVisitTitle,
  setNewVisitTitle,
  editingVisitId,
  setEditingVisitId,
  editingVisitTitle,
  setEditingVisitTitle,
  onCreateVisitFromEditor,
}: MemoryMapDesktopProps) {
  const [newMemoryTitle, setNewMemoryTitle] = useState("");
  const [memoryTitle, setMemoryTitle] = useState("");
  const [capturedAt, setCapturedAt] = useState("");
  const [locationLabel, setLocationLabel] = useState("");
  const [selectedVisitId, setSelectedVisitId] = useState("");
  const [visitSearch, setVisitSearch] = useState("");
  const [showVisitSuggestions, setShowVisitSuggestions] = useState(false);
  const [newNote, setNewNote] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteContent, setEditingNoteContent] = useState("");
  const [photoCaptions, setPhotoCaptions] = useState<Record<string, string>>({});
  const [selectedCoverPhotoId, setSelectedCoverPhotoId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedMemory) return;

    setMemoryTitle(selectedMemory.title);
    setCapturedAt(toDateTimeLocal(selectedMemory.capturedAt));
    setLocationLabel(selectedMemory.location.label ?? "");
    setSelectedVisitId(selectedMemory.visitId ?? "");

    const currentVisit = visits.find(
      (visit) => visit.id === selectedMemory.visitId
    );

    setVisitSearch(currentVisit?.title ?? "");
    setShowVisitSuggestions(false);
    setNewNote("");
    setEditingNoteId(null);

    setPhotoCaptions(
      Object.fromEntries(
        photos.map(({ photo }) => [photo.id, photo.caption ?? ""])
      )
    );

    const sortedPhotos = [...photos].sort(
      (a, b) => a.photo.sortOrder - b.photo.sortOrder
    );

    const existingCover = sortedPhotos.find(
      ({ photo }) => photo.id === selectedMemory.coverPhotoId
    );

    setSelectedCoverPhotoId(
      existingCover?.photo.id ?? sortedPhotos[0]?.photo.id ?? null
    );
  }, [selectedMemory?.id, photos, visits]);

  async function handleCreate() {
    const title = newMemoryTitle.trim();
    if (!title) return;

    try {
      await onCreateMemory(title);
      setNewMemoryTitle("");
    } catch {
      // The shell displays the error.
    }
  }

  async function handleSave() {
    if (!selectedMemory || !memoryTitle.trim() || !capturedAt) return;

    try {
      await onSaveMemory({
        title: memoryTitle.trim(),
        capturedAt: new Date(capturedAt).toISOString(),
        location: {
          ...selectedMemory.location,
          label: locationLabel.trim() || null,
        },
        visitId: selectedVisitId || null,
        coverPhotoId: selectedCoverPhotoId,
      });
    } catch {
      // The shell displays the error.
    }
  }

  async function handleAddNote() {
    if (!newNote.trim()) return;

    try {
      await onAddNote(newNote);
      setNewNote("");
    } catch {
      // The shell displays the error.
    }
  }

  async function handleSaveNote(noteId: string) {
    if (!editingNoteContent.trim()) return;

    try {
      await onUpdateNote(noteId, editingNoteContent);
      setEditingNoteId(null);
      setEditingNoteContent("");
    } catch {
      // The shell displays the error.
    }
  }

  async function handlePhotoSelection(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;

    try {
      await onAddPhotos(files);
      event.target.value = "";
    } catch {
      // The shell displays the error.
    }
  }

  return (
    <div className="map-ui-section">
      <div className="map-topbar">
        <div className="topbar-left">
          <Segmented
            value="memory"
            onChange={(value) => {
              if (value === "info") onBack();
            }}
            options={[
              { label: "Info Map", value: "info" },
              { label: "Memory Map", value: "memory" },
              { label: "Planner", value: "planner" },
            ]}
          />

          <Segmented
            value={style}
            onChange={setStyle}
            options={[
              {
                label: "Streets",
                value: "mapbox://styles/mapbox/streets-v12",
              },
              {
                label: "Outdoors",
                value: "mapbox://styles/mapbox/outdoors-v12",
              },
              {
                label: "Satellite",
                value: "mapbox://styles/mapbox/satellite-streets-v12",
              },
            ]}
          />
        </div>

        <div className="topbar-center">
          <div className="map-search">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) =>
                event.key === "Enter" && handleSearch()
              }
              placeholder="Search place or coordinates"
            />

            <button onClick={handleSearch}>🔍</button>
          </div>
        </div>

        <div className="topbar-right" />
      </div>

      <div className="desktop-zoom">
        <button onClick={() => mapRef.current?.zoomIn()}>＋</button>
        <button onClick={() => mapRef.current?.zoomOut()}>−</button>
      </div>

      <aside className="memory-desktop-sidebar">
        <section className="memory-visits-section">
          <h3>Visits</h3>

          <div className="memory-visit-create">
            <input
              type="text"
              value={newVisitTitle}
              onChange={(event) => setNewVisitTitle(event.target.value)}
              placeholder="New visit name"
            />
            <button
              type="button"
              onClick={() => void handleCreateVisit()}
              disabled={!newVisitTitle.trim()}
            >
              Add visit
            </button>
          </div>

          <div className="memory-visit-list">
            {visits.map((visit) => (
              <div key={visit.id} className="memory-visit-item">
                {editingVisitId === visit.id ? (
                  <div className="memory-visit-edit">
                    <input
                      type="text"
                      value={editingVisitTitle}
                      onChange={(event) =>
                        setEditingVisitTitle(event.target.value)
                      }
                    />
                    <button
                      type="button"
                      onClick={() => void handleRenameVisit()}
                      disabled={!editingVisitTitle.trim()}
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVisitId(null);
                        setEditingVisitTitle("");
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      className={`memory-visit-select-button ${activeSelectedVisitId === visit.id ? "active" : ""
                        }`}
                      aria-pressed={activeSelectedVisitId === visit.id}
                      onClick={() => onSelectVisit(visit.id)}
                    >
                      {visit.title}
                    </button>
                    <div className="memory-visit-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVisitId(visit.id);
                          setEditingVisitTitle(visit.title);
                        }}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteVisit(visit.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}

            {visits.length === 0 && <p>No visits yet.</p>}
          </div>
        </section>

        <h3>Timeline</h3>

        <div className="timeline-filter-list">
          {[
            { label: "All time", value: "all" },
            { label: "Today", value: "today" },
            { label: "This week", value: "week" },
            { label: "This month", value: "month" },
            { label: "Last month", value: "lastMonth" },
            { label: "This year", value: "year" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              className={`timeline-filter-option ${timelineFilter === option.value ? "active" : ""
                }`}
              aria-pressed={timelineFilter === option.value}
              onClick={() => {
                setTimelineFilter(
                  option.value as
                  | "all"
                  | "today"
                  | "week"
                  | "month"
                  | "lastMonth"
                  | "year"
                );
                setSelectedArchiveYear(null);
                setSelectedArchiveMonth(null);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="memory-archive">
          <h4>Browse by year</h4>

          {memoryArchive.map(({ year, months }) => (
            <div key={year} className="memory-archive-year">
              <button
                type="button"
                className={`memory-archive-year-button ${selectedArchiveYear === year &&
                  selectedArchiveMonth === null
                  ? "active"
                  : ""
                  }`}
                onClick={() => {
                  setTimelineFilter("all");
                  setSelectedArchiveYear(
                    selectedArchiveYear === year ? null : year
                  );
                  setSelectedArchiveMonth(null);
                }}
              >
                <span>{selectedArchiveYear === year ? "▼" : "▶"} {year}</span>
                <span>
                  {memories.filter(
                    (memory) =>
                      new Date(memory.capturedAt).getFullYear() === year
                  ).length}
                </span>
              </button>

              {selectedArchiveYear === year && (
                <div className="memory-archive-months">
                  {months.map((month) => {
                    const monthName = new Date(year, month, 1).toLocaleDateString(
                      undefined,
                      { month: "long" }
                    );

                    const count = memories.filter((memory) => {
                      const date = new Date(memory.capturedAt);
                      return (
                        date.getFullYear() === year &&
                        date.getMonth() === month
                      );
                    }).length;

                    return (
                      <button
                        key={month}
                        type="button"
                        className={`memory-archive-month-button ${selectedArchiveMonth === month ? "active" : ""
                          }`}
                        onClick={() => {
                          setSelectedArchiveMonth(
                            selectedArchiveMonth === month ? null : month
                          );
                        }}
                      >
                        <span>{monthName}</span>
                        <span>{count}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>

        <p>{filteredMemories.length} memories</p>

        {filteredMemories.map((memory) => (
          <button
            key={memory.id}
            onClick={() => onSelectMemory(memory)}
            className={`memory-list-button ${selectedMemory?.id === memory.id ? "active" : ""
              }`}
          >
            <strong>{memory.title}</strong>
            <span>
              {new Date(memory.capturedAt).toLocaleDateString()}
            </span>
          </button>
        ))}
      </aside>

      {selectedMemory && (
        <aside className="memory-desktop-editor">

          <div className="memory-editor-header">
            <h3>Edit memory</h3>
            <button onClick={onCloseEditor}>Close</button>
          </div>

          {editorLoading ? (
            <p>Loading memory…</p>
          ) : (
            <>
              <label className="memory-editor-label">
                Title
                <input
                  value={memoryTitle}
                  onChange={(event) => setMemoryTitle(event.target.value)}
                  className="memory-editor-input"
                />
              </label>

              <label className="memory-editor-label">
                Date and time
                <input
                  type="datetime-local"
                  value={capturedAt}
                  onChange={(event) => setCapturedAt(event.target.value)}
                  className="memory-editor-input"
                />
              </label>

              <label className="memory-editor-label">
                Location name
                <input
                  value={locationLabel}
                  onChange={(event) => setLocationLabel(event.target.value)}
                  placeholder="Add a place name"
                  className="memory-editor-input"
                />
              </label>

              <div className="memory-editor-label memory-visit-search">
                <label htmlFor="memory-visit-search">Visit</label>

                <input
                  id="memory-visit-search"
                  type="text"
                  value={visitSearch}
                  placeholder="Search visits..."
                  className="memory-editor-input"
                  disabled={editorSaving}
                  onFocus={() => setShowVisitSuggestions(true)}
                  onChange={(event) => {
                    setVisitSearch(event.target.value);
                    setSelectedVisitId("");
                    setShowVisitSuggestions(true);
                  }}
                />

                {showVisitSuggestions && (
                  <div className="memory-visit-suggestions">
                    {visits
                      .filter((visit) =>
                        visit.title.toLowerCase().includes(visitSearch.toLowerCase())
                      )
                      .slice(0, 8)
                      .map((visit) => (
                        <button
                          key={visit.id}
                          type="button"
                          onClick={() => {
                            setSelectedVisitId(visit.id);
                            setVisitSearch(visit.title);
                            setShowVisitSuggestions(false);
                          }}
                        >
                          {visit.title}
                        </button>
                      ))}

                    {visits.filter((visit) =>
                      visit.title.toLowerCase().includes(visitSearch.toLowerCase())
                    ).length === 0 && <p>No matching visits</p>}

                    {visitSearch.trim() &&
                      !visits.some(
                        (visit) =>
                          visit.title.toLowerCase() === visitSearch.trim().toLowerCase()
                      ) && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const newVisitId = await onCreateVisitFromEditor(visitSearch);
                              setSelectedVisitId(newVisitId);
                              setShowVisitSuggestions(false);
                            } catch (error) {
                              console.error("Could not create visit", error);
                            }
                          }}
                        >
                          Create new visit: "{visitSearch.trim()}"
                        </button>
                      )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSelectedVisitId("");
                    setVisitSearch("");
                    setShowVisitSuggestions(false);
                  }}
                >
                  Clear visit
                </button>
              </div>

              <p>
                Coordinates:{" "}
                {selectedMemory.location.coordinates.latitude.toFixed(5)},{" "}
                {selectedMemory.location.coordinates.longitude.toFixed(5)}
              </p>

        {/*       <button
                onClick={handleSave}
                disabled={editorSaving || !memoryTitle.trim() || !capturedAt}
              >
                {editorSaving ? "Saving…" : "Save changes"}
              </button> */}

              <hr />

              <h4>Photos</h4>

              <div className="memory-photo-grid">
                {photos.map(({ photo, imageUrl }) => (
                  <div key={photo.id} className="memory-photo-item">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={photo.caption ?? photo.originalFileName}
                        className="memory-photo-thumbnail"
                      />
                    ) : (
                      <p>{photo.originalFileName} (image unavailable)</p>
                    )}

                    <label className="memory-editor-label">
                      Photo caption
                      <input
                        type="text"
                        className="memory-editor-input"
                        value={photoCaptions[photo.id] ?? ""}
                        onChange={(event) =>
                          setPhotoCaptions((current) => ({
                            ...current,
                            [photo.id]: event.target.value,
                          }))
                        }
                        disabled={editorSaving}
                        placeholder="Add a caption..."
                      />
                    </label>

                    <div className="memory-photo-actions">
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdatePhoto(
                            photo.id,
                            photoCaptions[photo.id] ?? ""
                          )
                        }
                        disabled={editorSaving}
                      >
                        Save caption
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedCoverPhotoId(photo.id)}
                        disabled={editorSaving}
                      >
                        {selectedCoverPhotoId === photo.id ? "Hero photo" : "Set as cover"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm("Delete this photo?")) {
                            void onDeletePhoto(photo.id);
                          }
                        }}
                        disabled={editorSaving}
                      >
                        Delete photo
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <label className="memory-editor-label memory-editor-label--spaced">
                Add photos
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoSelection}
                  disabled={editorSaving}
                  className="memory-editor-input"
                />
              </label>

              <hr />

              <h4>Notes</h4>

              {notes.map((note) => (
                <div key={note.id} className="memory-note-item">
                  {editingNoteId === note.id ? (
                    <>
                      <textarea
                        value={editingNoteContent}
                        onChange={(event) =>
                          setEditingNoteContent(event.target.value)
                        }
                        rows={4}
                        className="memory-note-textarea"
                      />
                      <button
                        onClick={() => handleSaveNote(note.id)}
                        disabled={editorSaving}
                      >
                        Save note
                      </button>
                      <button onClick={() => setEditingNoteId(null)}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="memory-note-content">
                        {note.content}
                      </p>
                      <button
                        onClick={() => {
                          setEditingNoteId(note.id);
                          setEditingNoteContent(note.content);
                        }}
                      >
                        Edit note
                      </button>
                    </>
                  )}
                </div>
              ))}

              <label className="memory-editor-label memory-editor-label--spaced">
                Add a note
                <textarea
                  value={newNote}
                  onChange={(event) => setNewNote(event.target.value)}
                  placeholder="Write a reflection…"
                  rows={4}
                  className="memory-note-textarea"
                />
              </label>

              <button
                onClick={handleAddNote}
                disabled={editorSaving || !newNote.trim()}
              >
                Add note
              </button>

              <button
                onClick={handleSave}
                disabled={editorSaving || !memoryTitle.trim() || !capturedAt}
              >
                {editorSaving ? "Saving…" : "Save changes"}
              </button>

              <button
  type="button"
  onClick={() => {
    if (window.confirm("Delete this memory? You can restore it later.")) {
      void onDeleteMemory();
    }
  }}
  disabled={editorSaving}
>
  Delete Memory
</button>
            </>
          )}

          {editorError && (
            <p className="memory-editor-error" role="alert">
              {editorError}
            </p>
          )}
        </aside>
      )}
    </div>
  );
}

export default React.memo(MemoryMapDesktop);