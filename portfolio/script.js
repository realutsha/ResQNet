// === MOBILE MENU TOGGLE ===

// Open or close the mobile navigation
function toggleMenu() {
    var nav = document.getElementById("navbar");
    nav.classList.toggle("open");
}

// Close mobile menu when a link is clicked
document.querySelectorAll(".nav-link").forEach(function (link) {
    link.addEventListener("click", function () {
        document.getElementById("navbar").classList.remove("open");
    });
});

// === ACTIVE LINK ON SCROLL ===

// Highlight the nav link matching the visible section
window.addEventListener("scroll", function () {
    var sections = document.querySelectorAll("section");
    var links = document.querySelectorAll(".nav-link");
    var scrollPos = window.scrollY + 100;

    sections.forEach(function (sec) {
        if (scrollPos >= sec.offsetTop && scrollPos < sec.offsetTop + sec.offsetHeight) {
            links.forEach(function (l) { l.classList.remove("active"); });
            var match = document.querySelector('.nav-link[href="#' + sec.id + '"]');
            if (match) match.classList.add("active");
        }
    });
});

// === PROJECT BUTTONS ===

// Show GitHub / Demo buttons only when URLs are provided
document.querySelectorAll(".project-links").forEach(function (el) {
    var gh = el.getAttribute("data-github");
    var demo = el.getAttribute("data-demo");

    if (gh && gh.trim() !== "") {
        var a = document.createElement("a");
        a.href = gh; a.target = "_blank"; a.rel = "noopener";
        a.className = "btn outline btn-sm"; a.textContent = "GitHub";
        el.appendChild(a);
    }
    if (demo && demo.trim() !== "") {
        var a = document.createElement("a");
        a.href = demo; a.target = "_blank"; a.rel = "noopener";
        a.className = "btn primary btn-sm"; a.textContent = "Live Demo";
        el.appendChild(a);
    }
});

// === CONTACT INFO ===

// Show contact cards only when data-value is filled in
document.querySelectorAll(".contact-card").forEach(function (card) {
    var type = card.getAttribute("data-type");
    var val = card.getAttribute("data-value");

    // Hide cards with no value
    if (!val || val.trim() === "") {
        card.style.display = "none";
        return;
    }

    var p = card.querySelector(".contact-val");

    if (type === "email") {
        p.innerHTML = '<a href="mailto:' + val + '">' + val + '</a>';
    } else if (type === "phone") {
        p.textContent = val;
    } else if (type === "github") {
        var name = val.replace("https://github.com/", "");
        p.innerHTML = '<a href="' + val + '" target="_blank">' + name + '</a>';
    } else if (type === "linkedin") {
        var name = val.replace("https://www.linkedin.com/in/", "").replace("/", "");
        p.innerHTML = '<a href="' + val + '" target="_blank">' + name + '</a>';
    }
});
