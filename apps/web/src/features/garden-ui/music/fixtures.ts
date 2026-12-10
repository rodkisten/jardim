import type { MusicBlock } from './schema';

/** Synthetic examples only; never use as listening data. */
export const musicFixtures = [
  {
    "version": 1,
    "id": "demo-music-track-card",
    "type": "music-track-card",
    "title": "Demo · music-track-card",
    "track": {
      "id": "demo-track",
      "title": "Invisible String",
      "artist": "Taylor Swift",
      "album": "folklore"
    },
    "plays": 42
  },
  {
    "version": 1,
    "id": "demo-music-stats-grid",
    "type": "music-stats-grid",
    "title": "Demo · music-stats-grid",
    "metrics": [
      {
        "id": "plays",
        "label": "Reproduções",
        "value": 42,
        "change": 12
      },
      {
        "id": "minutes",
        "label": "Minutos",
        "value": 180
      }
    ]
  },
  {
    "version": 1,
    "id": "demo-listening-heatmap",
    "type": "listening-heatmap",
    "title": "Demo · listening-heatmap",
    "days": [
      {
        "date": "2026-11-01",
        "plays": 0
      },
      {
        "date": "2026-11-02",
        "plays": 1
      },
      {
        "date": "2026-11-03",
        "plays": 2
      },
      {
        "date": "2026-11-04",
        "plays": 3
      },
      {
        "date": "2026-11-05",
        "plays": 4
      },
      {
        "date": "2026-11-06",
        "plays": 5
      },
      {
        "date": "2026-11-07",
        "plays": 6
      },
      {
        "date": "2026-11-08",
        "plays": 0
      },
      {
        "date": "2026-11-09",
        "plays": 1
      },
      {
        "date": "2026-11-10",
        "plays": 2
      },
      {
        "date": "2026-11-11",
        "plays": 3
      },
      {
        "date": "2026-11-12",
        "plays": 4
      },
      {
        "date": "2026-11-13",
        "plays": 5
      },
      {
        "date": "2026-11-14",
        "plays": 6
      },
      {
        "date": "2026-11-15",
        "plays": 0
      },
      {
        "date": "2026-11-16",
        "plays": 1
      },
      {
        "date": "2026-11-17",
        "plays": 2
      },
      {
        "date": "2026-11-18",
        "plays": 3
      },
      {
        "date": "2026-11-19",
        "plays": 4
      },
      {
        "date": "2026-11-20",
        "plays": 5
      },
      {
        "date": "2026-11-21",
        "plays": 6
      },
      {
        "date": "2026-11-22",
        "plays": 0
      },
      {
        "date": "2026-11-23",
        "plays": 1
      },
      {
        "date": "2026-11-24",
        "plays": 2
      },
      {
        "date": "2026-11-25",
        "plays": 3
      },
      {
        "date": "2026-11-26",
        "plays": 4
      },
      {
        "date": "2026-11-27",
        "plays": 5
      },
      {
        "date": "2026-11-28",
        "plays": 6
      }
    ]
  },
  {
    "version": 1,
    "id": "demo-listening-history",
    "type": "listening-history",
    "title": "Demo · listening-history",
    "points": [
      {
        "label": "Seg",
        "value": 5
      },
      {
        "label": "Ter",
        "value": 12
      },
      {
        "label": "Qua",
        "value": 8
      }
    ]
  },
  {
    "version": 1,
    "id": "demo-music-dna",
    "type": "music-dna",
    "title": "Demo · music-dna",
    "bpm": 95,
    "key": "G",
    "features": [
      {
        "id": "energy",
        "label": "Energia",
        "value": 0.6,
        "provider": "Fixture"
      },
      {
        "id": "dance",
        "label": "Danceability",
        "value": null
      }
    ]
  },
  {
    "version": 1,
    "id": "demo-mood-scatter",
    "type": "mood-scatter",
    "title": "Demo · mood-scatter",
    "points": [
      {
        "id": "a",
        "label": "Faixa A",
        "energy": 0.3,
        "valence": 0.7
      },
      {
        "id": "b",
        "label": "Faixa B",
        "energy": 0.8,
        "valence": 0.4
      }
    ]
  },
  {
    "version": 1,
    "id": "demo-mood-timeline",
    "type": "mood-timeline",
    "title": "Demo · mood-timeline",
    "points": [
      {
        "label": "08h",
        "energy": 0.3,
        "valence": 0.5
      },
      {
        "label": "12h",
        "energy": 0.8,
        "valence": null
      }
    ]
  },
  {
    "version": 1,
    "id": "demo-music-relations",
    "type": "music-relations",
    "title": "Demo · music-relations",
    "relations": [
      {
        "id": "note",
        "label": "Nota de exemplo",
        "kind": "direct",
        "reason": "Menção explícita"
      },
      {
        "id": "session",
        "label": "Sessão de exemplo",
        "kind": "inferred",
        "reason": "Proximidade temporal",
        "confidence": 0.7
      }
    ]
  },
  {
    "version": 1,
    "id": "demo-music-location-map",
    "type": "music-location-map",
    "title": "Demo · music-location-map",
    "locations": [
      {
        "id": "sp",
        "label": "São Paulo",
        "latitude": -23.55,
        "longitude": -46.63,
        "plays": 20
      }
    ]
  },
  {
    "version": 1,
    "id": "demo-music-session-timeline",
    "type": "music-session-timeline",
    "title": "Demo · music-session-timeline",
    "sessions": [
      {
        "id": "session",
        "startedAt": "2026-12-01T08:00:00-03:00",
        "label": "Manhã",
        "plays": 5,
        "durationMs": 900000
      }
    ]
  },
  {
    "version": 1,
    "id": "demo-music-top-albums",
    "type": "music-top-albums",
    "title": "Demo · music-top-albums",
    "albums": [
      {
        "id": "album",
        "title": "folklore",
        "artist": "Taylor Swift",
        "plays": 42
      }
    ]
  },
  {
    "version": 1,
    "id": "demo-music-enrichment-progress",
    "type": "music-enrichment-progress",
    "title": "Demo · music-enrichment-progress",
    "total": 100,
    "completed": 60,
    "pending": 25,
    "partial": 10,
    "failed": 5
  }
] satisfies MusicBlock[];
