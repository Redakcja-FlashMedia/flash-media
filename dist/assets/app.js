(() => {
  const menuBtn = document.querySelector("[data-menu-toggle]");
  const navList = document.querySelector("[data-nav-list]");
  if (menuBtn && navList) {
    menuBtn.addEventListener("click", () => {
      const open = navList.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
  }

  const filterButtons = Array.from(document.querySelectorAll("[data-filter]"));
  const searchInput = document.querySelector("[data-search]");
  const cards = Array.from(document.querySelectorAll("[data-article-card]"));
  const emptyNotice = document.querySelector("[data-empty-filter]");

  if (!cards.length) return;

  let activeCategory = "all";
  let query = "";

  const applyFilter = () => {
    let visible = 0;
    const normalized = query.trim().toLowerCase();

    for (const card of cards) {
      const cat = card.dataset.category || "";
      const hay = (card.dataset.search || "").toLowerCase();
      const matchCat = activeCategory === "all" || cat === activeCategory;
      const matchQuery = !normalized || hay.includes(normalized);
      const show = matchCat && matchQuery;
      card.hidden = !show;
      if (show) visible += 1;
    }

    if (emptyNotice) {
      emptyNotice.hidden = visible > 0;
    }
  };

  for (const btn of filterButtons) {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.filter || "all";
      for (const b of filterButtons) {
        b.classList.toggle("is-active", b === btn);
      }
      applyFilter();
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", (event) => {
      query = event.target.value || "";
      applyFilter();
    });
  }
})();
