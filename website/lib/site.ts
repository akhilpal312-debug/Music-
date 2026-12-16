import apk from "@/lib/apk.json";

export const site = {
  name: "Comfort Music",
  appName: "Comfort",
  tagline: "Your Music, Your Comfort",
  legacyTagline: "Feel the Music, Live in Comfort",
  title: "Comfort Music – Your Music, Your Comfort",
  description:
    "Comfort Music is the official website of Comfort, the free Android music player by Akhil. Discover music, search songs, play real previews in your browser and download the Comfort Android app.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://comfort-music.pages.dev").replace(/\/$/, ""),
  developer: {
    name: "Akhil",
    role: "Developer & Creator",
    instagramHandle: "@iamakhil_yt",
    instagramUrl: "https://www.instagram.com/iamakhil_yt/",
    image: "/img/akhil.png",
  },
  repo: "https://github.com/akhilpal312-debug/Music-",
  issues: "https://github.com/akhilpal312-debug/Music-/issues",
  releases: "https://github.com/akhilpal312-debug/Music-/releases",
  license: "GPL-3.0",
  apk,
} as const;

export const legacyNavLinks = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "Screenshots", href: "#screenshots" },
  { label: "Download", href: "#download" },
  { label: "About", href: "#about" },
] as const;

export const primaryNav = [
  { label: "Home", href: "/" },
  { label: "Discover", href: "/discover" },
  { label: "Playlists", href: "/playlists" },
  { label: "Favorites", href: "/favorites" },
  { label: "Player", href: "/player" },
  { label: "Features", href: "/features" },
  { label: "Download", href: "/download" },
] as const;

export const mobileExtraNav = [
  { label: "Search", href: "/search" },
  { label: "About Developer", href: "/about" },
  { label: "Support", href: "/support" },
] as const;

export const footerNav = [
  { label: "Home", href: "/" },
  { label: "Music Discovery", href: "/discover" },
  { label: "Search", href: "/search" },
  { label: "Playlists", href: "/playlists" },
  { label: "Favorites", href: "/favorites" },
  { label: "Music Player", href: "/player" },
  { label: "Features", href: "/features" },
  { label: "Download App", href: "/download" },
  { label: "About Developer", href: "/about" },
  { label: "Support", href: "/support" },
] as const;

export const features = [
  {
    icon: "play",
    title: "Music Player",
    body: "A calm now-playing screen with artwork, queue, shuffle, repeat and instant seek — the controls you need, nothing more.",
  },
  {
    icon: "download",
    title: "Offline Mode",
    body: "Keep the tracks you love on your phone and keep listening when the signal drops, with a real offline library behind it.",
  },
  {
    icon: "sliders",
    title: "Custom Effects",
    body: "Playback speed, pitch and reverb with quick presets, plus a sleep timer that stops the music when you drift off.",
  },
  {
    icon: "headphones",
    title: "Background Playback",
    body: "Leave the app, lock the screen or open something else — your music keeps playing from a foreground service.",
  },
  {
    icon: "sparkles",
    title: "Personalised Music",
    body: "A home feed built around new releases, artists and the songs you already return to, refreshed as you listen.",
  },
  {
    icon: "mic",
    title: "Synchronised Lyrics",
    body: "Time-synced lyrics scroll with the song, with translation and karaoke views when you want to sing along.",
  },
  {
    icon: "list",
    title: "Playlists & Library",
    body: "Build playlists, save songs, albums and artists, and move through your library from one quiet place.",
  },
  {
    icon: "palette",
    title: "Glass Appearance",
    body: "Tune the colour, frost and tint of the interface until the whole app feels like it belongs to you.",
  },
] as const;

export const screenshots = [
  {
    src: "/img/player.jpg",
    title: "Now Playing",
    caption: "A full-screen player built around the artwork, with the queue and the song in reach.",
    width: 720,
    height: 1600,
  },
  {
    src: "/img/lyrics.jpg",
    title: "Lyrics",
    caption: "Synced lyrics that follow the beat, with translation and karaoke options.",
    width: 720,
    height: 1600,
  },
  {
    src: "/img/home.jpg",
    title: "Home",
    caption: "Your shelves, the new releases and the songs you already return to.",
    width: 720,
    height: 1600,
  },
  {
    src: "/img/new.jpg",
    title: "New",
    caption: "Albums, singles and music videos, out this week and climbing the charts.",
    width: 720,
    height: 1600,
  },
  {
    src: "/img/radio.jpg",
    title: "Radio",
    caption: "Stations for every mood and moment, from a slow morning to a long drive.",
    width: 720,
    height: 1600,
  },
  {
    src: "/img/search.jpg",
    title: "Search",
    caption: "Find a song, an artist or an album, and pick up the searches you made before.",
    width: 720,
    height: 1600,
  },
] as const;
