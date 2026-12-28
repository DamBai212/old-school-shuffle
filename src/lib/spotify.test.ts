import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();

function tokenResponse() {
  return { ok: true, json: async () => ({ access_token: "tok", expires_in: 3600, token_type: "Bearer" }) };
}

function apiTrack(id: string) {
  return {
    id,
    name: `Track ${id}`,
    duration_ms: 185000,
    preview_url: null,
    external_urls: { spotify: `https://open.spotify.com/track/${id}` },
    artists: [{ name: "A" }, { name: "B" }],
    album: { images: [{ url: `https://i.scdn.co/${id}.jpg` }] }
  };
}

function playlistResponse(items: Array<{ track: ReturnType<typeof apiTrack> | null }>) {
  return {
    ok: true,
    json: async () => ({
      id: "pl1",
      name: "Night Shift",
      description: "Late &amp; low <a href='x'>mix</a>",
      external_urls: { spotify: "https://open.spotify.com/playlist/pl1" },
      images: [],
      owner: { display_name: "" },
      tracks: { total: items.length, items }
    })
  };
}

async function load() {
  vi.resetModules();
  return import("./spotify");
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("SPOTIFY_CLIENT_ID", "id");
  vi.stubEnv("SPOTIFY_CLIENT_SECRET", "secret");
  vi.stubEnv("SPOTIFY_EDITORIAL_PLAYLIST_ID", "pl1");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getSpotifyEditorialPlaylist", () => {
  it("reports missing-config without touching the network", async () => {
    vi.stubEnv("SPOTIFY_CLIENT_SECRET", "");
    const { getSpotifyEditorialPlaylist } = await load();

    expect(await getSpotifyEditorialPlaylist()).toEqual({
      playlist: null,
      status: "missing-config"
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps the API payload: drops null tracks, caps at five, strips HTML, joins artists", async () => {
    const items = [
      { track: null },
      ...["1", "2", "3", "4", "5", "6"].map((id) => ({ track: apiTrack(id) }))
    ];
    fetchMock
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(playlistResponse(items));
    const { getSpotifyEditorialPlaylist } = await load();

    const { status, playlist } = await getSpotifyEditorialPlaylist();

    expect(status).toBe("ready");
    expect(playlist?.tracks.map((track) => track.id)).toEqual(["1", "2", "3", "4", "5"]);
    expect(playlist?.tracks[0]?.artistLine).toBe("A, B");
    expect(playlist?.tracks[0]?.previewUrl).toBeNull();
    expect(playlist?.description).toBe("Late & low mix");
    expect(playlist?.ownerName).toBe("Spotify editorial");
    expect(playlist?.imageUrl).toBeNull();
  });

  it.each([
    ["spotify:playlist:abc123", "abc123"],
    ["https://open.spotify.com/playlist/abc123?si=zzz", "abc123"],
    ["  abc123  ", "abc123"]
  ])("normalizes playlist id %s", async (input, expectedId) => {
    vi.stubEnv("SPOTIFY_EDITORIAL_PLAYLIST_ID", input);
    fetchMock
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(playlistResponse([]));
    const { getSpotifyEditorialPlaylist } = await load();

    await getSpotifyEditorialPlaylist();

    expect(String(fetchMock.mock.calls[1]?.[0])).toContain(`/playlists/${expectedId}?`);
  });

  it("reuses the cached access token across calls", async () => {
    fetchMock
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValue(playlistResponse([]));
    const { getSpotifyEditorialPlaylist } = await load();

    await getSpotifyEditorialPlaylist();
    await getSpotifyEditorialPlaylist();

    const tokenCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("accounts.spotify.com")
    );
    expect(tokenCalls).toHaveLength(1);
  });

  it("returns error when the token request is rejected", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false });
    const { getSpotifyEditorialPlaylist } = await load();

    expect((await getSpotifyEditorialPlaylist()).status).toBe("error");
  });

  it("returns error instead of throwing when fetch fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockRejectedValueOnce(new Error("network down"));
    const { getSpotifyEditorialPlaylist } = await load();

    expect((await getSpotifyEditorialPlaylist()).status).toBe("error");
  });
});
