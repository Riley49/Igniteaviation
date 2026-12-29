(() => {
  const button = document.getElementById("theme");
  function apply(dark) {
    document.documentElement.classList.toggle("dark", dark);
    button.querySelector("span").textContent = dark ? "Light mode" : "Dark mode";
  }
  try {
    apply(localStorage.getItem("ignite.theme") === "dark");
  } catch { apply(false); }
  button.onclick = () => {
    const dark = !document.documentElement.classList.contains("dark");
    apply(dark);
    try { localStorage.setItem("ignite.theme", dark ? "dark" : "light"); }
    catch { /* Keep the switch usable without storage. */ }
  };
})();
