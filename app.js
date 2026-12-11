const API = "https://api.jikan.moe/v4";
const state = { featured: [], selected: null };

const heroBg = document.querySelector("#heroBg");
const heroTitle = document.querySelector("#heroTitle");
const heroMeta = document.querySelector("#heroMeta");
const heroSynopsis = document.querySelector("#heroSynopsis");
const heroIndex = document.querySelector("#heroIndex");
const animeGrid = document.querySelector("#animeGrid");
const detailDialog = document.querySelector("#detailDialog");
const searchDialog = document.querySelector("#searchDialog");

function escapeHtml(value = "") {
  return value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
}

function frenchSynopsis(anime) {
  return anime.synopsis
    ? anime.synopsis.replace(/\s*\[Written by MAL Rewrite\]\s*$/, "")
    : "Synopsis bientôt disponible.";
}

function formatMeta(anime) {
  const year = anime.year || anime.aired?.prop?.from?.year || "";
  const rating = anime.rating ? anime.rating.split(" ")[0] : "";
  return `${year}${anime.type ? ` · ${anime.type}` : ""}${rating ? ` · ${rating}` : ""}`;
}

function setHero(anime, index = 0) {
  state.selected = anime;
  heroBg.style.opacity = "0";
  setTimeout(() => {
    const image = anime.images?.jpg?.large_image_url || anime.images?.jpg?.image_url || "";
    heroBg.style.backgroundImage = `url("${image}")`;
    heroBg.style.opacity = "1";
  }, 180);
  heroTitle.textContent = anime.title;
  heroMeta.innerHTML = `<span class="score">★ ${anime.score || "—"}</span><span class="dot"></span><span>${escapeHtml(formatMeta(anime))}</span><span class="dot"></span><span>${escapeHtml(anime.status || "")}</span>`;
  heroSynopsis.textContent = frenchSynopsis(anime);
  heroIndex.textContent = String(index + 1).padStart(2, "0");
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Erreur API: ${response.status}`);
  return response.json();
}

async function loadPopular() {
  try {
    const { data } = await fetchJson(`${API}/top/anime?filter=bypopularity&limit=15&sfw=true`);
    state.featured = data.slice(0, 5);
    setHero(state.featured[0], 0);
    document.querySelector("#heroTotal").textContent = String(state.featured.length).padStart(2, "0");
    renderCards(data.slice(0, 10));
  } catch (error) {
    animeGrid.innerHTML = `<p>Impossible de charger les animés. Vérifiez votre connexion.</p>`;
  }
}

function renderCards(animes) {
  animeGrid.innerHTML = animes.map(anime => {
    const image = anime.images?.jpg?.large_image_url || anime.images?.jpg?.image_url || "";
    const year = anime.year || anime.aired?.prop?.from?.year || "À venir";
    return `
      <article class="anime-card" data-id="${anime.mal_id}" tabindex="0">
        <div class="poster-wrap">
          <img src="${escapeHtml(image)}" alt="Affiche de ${escapeHtml(anime.title)}" loading="lazy" />
          <span class="card-score">★ ${anime.score || "—"}</span>
          ${anime.trailer?.youtube_id ? `<span class="card-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7Z"/></svg></span>` : ""}
        </div>
        <h3>${escapeHtml(anime.title)}</h3>
        <p>${escapeHtml(anime.type || "Anime")} · ${year}</p>
      </article>`;
  }).join("");

  document.querySelectorAll(".anime-card").forEach(card => {
    const open = () => openDetails(Number(card.dataset.id));
    card.addEventListener("click", open);
    card.addEventListener("keydown", event => {
      if (event.key === "Enter") open();
    });
  });
}

async function openDetails(id) {
  try {
    const { data } = await fetchJson(`${API}/anime/${id}/full`);
    const image = data.images?.jpg?.large_image_url || data.images?.jpg?.image_url || "";
    const trailer = data.trailer?.embed_url;
    document.querySelector("#detailContent").innerHTML = `
      <div class="detail-hero" style="background-image:url('${escapeHtml(image)}')"></div>
      <div class="detail-body">
        <img src="${escapeHtml(image)}" alt="Affiche de ${escapeHtml(data.title)}" />
        <div class="detail-info">
          <h2>${escapeHtml(data.title)}</h2>
          <div class="meta"><span class="score">★ ${data.score || "—"}</span><span class="dot"></span><span>${escapeHtml(formatMeta(data))}</span></div>
          <p>${escapeHtml(frenchSynopsis(data))}</p>
          <div class="genres">${(data.genres || []).map(g => `<span class="genre">${escapeHtml(g.name)}</span>`).join("")}</div>
          ${trailer ? `<button class="detail-trailer" id="detailTrailer">▶ Bande-annonce</button>` : ""}
        </div>
      </div>`;
    detailDialog.showModal();
    if (trailer) document.querySelector("#detailTrailer").addEventListener("click", () => openTrailer(trailer));
  } catch (error) {
    console.error(error);
  }
}

function openTrailer(url) {
  if (url) window.open(url, "_blank", "noopener,noreferrer");
  else if (state.selected?.trailer?.embed_url) window.open(state.selected.trailer.embed_url, "_blank", "noopener,noreferrer");
}

document.querySelector("#heroDetails").addEventListener("click", () => state.selected && openDetails(state.selected.mal_id));
document.querySelector("#heroTrailer").addEventListener("click", () => openTrailer(state.selected?.trailer?.embed_url));
document.querySelector("#closeDetails").addEventListener("click", () => detailDialog.close());
document.querySelector("#searchToggle").addEventListener("click", () => {
  searchDialog.showModal();
  setTimeout(() => document.querySelector("#searchInput").focus(), 30);
});
document.querySelector("#closeSearch").addEventListener("click", () => searchDialog.close());

let searchTimer;
document.querySelector("#searchInput").addEventListener("input", event => {
  clearTimeout(searchTimer);
  const query = event.target.value.trim();
  if (query.length < 2) {
    document.querySelector("#searchResults").innerHTML = "";
    return;
  }
  searchTimer = setTimeout(() => search(query), 350);
});

async function search(query) {
  const results = document.querySelector("#searchResults");
  results.innerHTML = "<p>Recherche...</p>";
  try {
    const { data } = await fetchJson(`${API}/anime?q=${encodeURIComponent(query)}&limit=8&sfw=true`);
    results.innerHTML = data.map(anime => {
      const image = anime.images?.jpg?.small_image_url || "";
      return `
        <div class="search-result" data-id="${anime.mal_id}">
          <img src="${escapeHtml(image)}" alt="" />
          <div><strong>${escapeHtml(anime.title)}</strong><span>${escapeHtml(anime.type || "Anime")} · ${anime.year || anime.aired?.prop?.from?.year || ""}</span></div>
          <span class="result-score">★ ${anime.score || "—"}</span>
        </div>`;
    }).join("") || "<p>Aucun résultat.</p>";
    results.querySelectorAll(".search-result").forEach(result => {
      result.addEventListener("click", () => {
        searchDialog.close();
        openDetails(Number(result.dataset.id));
      });
    });
  } catch (error) {
    results.innerHTML = "<p>La recherche est momentanément indisponible.</p>";
  }
}

document.querySelector("#viewAll").addEventListener("click", event => {
  event.preventDefault();
  searchDialog.showModal();
  setTimeout(() => document.querySelector("#searchInput").focus(), 30);
});

loadPopular();
