
const worldPreferences = (() => {
  const defaults = {
    world_title:document.querySelector(".hero h1").textContent,
    about_me:document.querySelector(".about-text").textContent,
    media_url:null,
    video_offset:0,
    video_width:null,
    currently_reading_id:null,
    profile_image:null,
    theme:"light",
    links:[],
    aesthetic:"bubbles"
  };
  const fields = "world_title,about_me,media_url,video_offset,video_width,currently_reading_id,profile_image,theme,links,aesthetic";
  const migrationKey = "rems-world:appearance-migrated:v1";
  const listeners = new Set();
  let owner = null;
  let loadRevision = 0;
  let values = defaults;
  let state = "signed-out";
  let pending = Promise.resolve();

  function notify() {
    if (state === "ready" || state === "failed" || state === "signed-out") {
      document.documentElement.dataset.preferencesBoot = state === "failed" ? "failed" : "ready";
    }
    for (const listener of listeners) listener(values, state);
  }

  function previousSettings() {
    try {
      if (localStorage.getItem(migrationKey)) return null;
      const appearance = JSON.parse(localStorage.getItem("rems-world:appearance:v1") ?? "null");
      const title = appearance?.title ?? localStorage.getItem("rems-world:center-title:v1");
      const about = appearance?.about;
      const valid = (value, limit) => typeof value === "string" && value.trim() && value.length <= limit;
      if (!valid(title, 40) && !valid(about, 180)) return null;
      return {
        world_title:valid(title, 40) ? title.trim() : defaults.world_title,
        about_me:valid(about, 180) ? about.trim() : defaults.about_me
      };
    } catch {
      return null;
    }
  }

  async function read(userId) {
    const {data, error} = await client.from("world_preferences").select(fields).eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return data;
  }

  async function setOwner(userId) {
    if (userId === owner) return;
    const revision = ++loadRevision;
    owner = userId;
    values = defaults;
    state = userId ? "loading" : "signed-out";
    notify();
    if (!userId) return;

    try {
      let result = await read(userId);
      if (revision !== loadRevision) return;
      const previous = result ? null : previousSettings();
      if (previous) {
        const {error} = await client.from("world_preferences").upsert(
          {user_id:userId, ...previous}, {onConflict:"user_id", ignoreDuplicates:true}
        );
        if (error) throw error;
        result = await read(userId);
        if (result && revision === loadRevision) {
          try { localStorage.setItem(migrationKey, "yes"); } catch {}
        }
      }
      if (revision !== loadRevision) return;
      values = result ?? defaults;
      state = "ready";
    } catch {
      if (revision !== loadRevision) return;
      state = "failed";
    }
    notify();
  }

  function save(patch) {
    const userId = owner;
    const revision = loadRevision;
    const run = async () => {
      if (revision !== loadRevision || state !== "ready" || !userId) {
        throw new Error(state === "failed" ? "Couldn’t load your settings. Reload after checking the Supabase migration."
          : state === "loading" ? "Your settings are still loading." : "Sign in to save this to your world.");
      }
      const {data, error} = await client.from("world_preferences").upsert(
        {user_id:userId, ...patch}, {onConflict:"user_id", defaultToNull:false}
      ).select(fields).single();
      if (error) throw new Error("Couldn’t save to Supabase. Check your connection and try again.");
      if (revision !== loadRevision) throw new Error("Your sign-in changed. Please try again.");
      values = data;
      notify();
    };
    const operation = pending.then(run);
    pending = operation.catch(() => {});
    return operation;
  }

  if (client) {
    client.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => {
        if (!session) document.documentElement.dataset.preferencesBoot = "ready";
        setOwner(session?.user.id ?? null);
      }, 0);
    });
  }

  return {
    defaults,
    save,
    subscribe(listener) {
      listeners.add(listener);
      listener(values, state);
    }
  };
})();
