
import React from "react";
import type { Memory, MemoryNote, MemoryPhoto, Visit } from "../data/types";

interface MemoryPopupPhoto {
  photo: MemoryPhoto;
  imageUrl: string | null;
}

interface MemoryPopupProps {
  memory: Memory;
  visit?: Visit | null;
  notes: MemoryNote[];
  photos: MemoryPopupPhoto[];
  loading: boolean;
  error: string | null;
  onEdit: () => void;
  onClose: () => void;
}

export default function MemoryPopup({
  memory,
  visit,
  notes,
  photos,
  loading,
  error,
  onEdit,
  onClose,
}: MemoryPopupProps) {
  const sortedPhotos = [...photos].sort(
    (a, b) => a.photo.sortOrder - b.photo.sortOrder
  );

  const selectedCover = sortedPhotos.find(
    ({ photo }) => photo.id === memory.coverPhotoId
  );

  const mainPhoto = selectedCover ?? sortedPhotos[0];

  const additionalPhotos = sortedPhotos.filter(
    ({ photo }) => photo.id !== mainPhoto?.photo.id
  );

  const capturedDate = new Date(memory.capturedAt);
  const validDate = !Number.isNaN(capturedDate.getTime());

  return (
    <div className="memory-popup">
      <button
        className="memory-popup-close"
        onClick={onClose}
        aria-label="Close popup"
      >
        ×
      </button>

      <div className="memory-popup-content">

        {/* Main photo */}
        {mainPhoto?.imageUrl ? (
          <img
            className="memory-popup-hero"
            src={mainPhoto.imageUrl}
            alt={memory.title}
          />
        ) : (
          <div className="memory-popup-photo-placeholder">
            No photo
          </div>
        )}

        {/* Memory title and date */}
        <h3 className="memory-popup-title">
          {memory.title}
        </h3>

        {validDate && (
          <p className="memory-popup-date">
            {capturedDate.toLocaleDateString(undefined, {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
            {" · "}
            {capturedDate.toLocaleTimeString(undefined, {
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })}
          </p>
        )}

        {/* Weather */}
        {memory.weather && (
          <div className="memory-popup-weather">
            {memory.weather.icon && (
              <span className="memory-popup-weather-icon">
                {memory.weather.icon}
              </span>
            )}

            {memory.weather.temperatureC != null && (
              <span>{memory.weather.temperatureC}°C</span>
            )}

            {memory.weather.description && (
              <span>{memory.weather.description}</span>
            )}
          </div>
        )}

        {/* Visit */}
        {visit && (
          <div className="memory-popup-detail">
            <span className="memory-popup-label">Visit</span>
            <p>{visit.title}</p>
          </div>
        )}

        {/* Linked Info Map place */}
        {memory.infoMapPlace?.nameSnapshot && (
          <div className="memory-popup-detail">
            <span className="memory-popup-label">Linked place</span>
            <p>{memory.infoMapPlace.nameSnapshot}</p>
          </div>
        )}

        {/* Memory location */}
        {memory.location.label && (
          <div className="memory-popup-detail">
            <span className="memory-popup-label">Location</span>
            <p>{memory.location.label}</p>
          </div>
        )}

        {/* Additional photos */}
        {additionalPhotos.length > 0 && (
          <section className="memory-popup-photos">
            <h4>More Photos</h4>

            <div className="memory-popup-photo-grid">
              {additionalPhotos.map(({ photo, imageUrl }) => (
                imageUrl && (
                  <div className="memory-popup-photo" key={photo.id}>
                    <img src={imageUrl} alt={photo.caption || ""} />
                    {photo.caption && <span>{photo.caption}</span>}
                  </div>
                )
              ))}
            </div>
          </section>
        )}

        {/* Notes */}
        <section className="memory-popup-notes">
          <h4>Notes</h4>

          {notes.length > 0 ? (
            notes.map((note) => (
              <div className="memory-popup-note" key={note.id}>
                <p>{note.content}</p>
                <span>
                  {new Date(note.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))
          ) : (
            <p className="memory-popup-empty">No notes yet.</p>
          )}
        </section>

        {/* Technical coordinates */}
        <details className="memory-popup-technical">
          <summary>Technical Location Details</summary>
          <p className="memory-popup-coordinates">
            Latitude: {memory.location.coordinates.latitude}
            <br />
            Longitude: {memory.location.coordinates.longitude}
          </p>
        </details>

        {loading && (
          <p className="memory-popup-empty">Loading memory details...</p>
        )}

        {error && (
          <p className="memory-popup-error">{error}</p>
        )}
      </div>

      <div className="memory-popup-actions">
        <button onClick={onEdit}>Edit Memory</button>
      </div>
    </div>
  );
}