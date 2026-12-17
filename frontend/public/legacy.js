(() => {
  "use strict";

  const body = document.body;
  const header = document.getElementById("siteHeader");

  /* =========================================================
     1. BOY TOP-TO-BOTTOM CROP ANIMATION
  ========================================================= */

/* =========================================================
   SKIP BOY CROP SLICES ON RETURN VISIT
========================================================= */
  const slicesHost = document.querySelector(".hero-model__slices");
  const skipFullIntro =
    document.body.dataset.flexSkipIntro === "1" ||
    Boolean(window.__flexHomeIntroSeen);

  if (slicesHost && !skipFullIntro) {


    const totalSlices = 14;

    for (let index = 0; index < totalSlices; index += 1) {
      const sliceImage = document.createElement("img");

      sliceImage.src = "/assets/images/dash1.png";
      sliceImage.alt = "";
      sliceImage.setAttribute("aria-hidden", "true");

      /*
        Slightly overlap adjacent horizontal slices.
        This removes thin transparent gaps during the opening reveal.
      */
      const sliceOverlap = 0.10;
      const rawTop = (index / totalSlices) * 100;
      const rawBottom =
        100 - ((index + 1) / totalSlices) * 100;

      const topCrop =
        index === 0
          ? 0
          : Math.max(0, rawTop - sliceOverlap);

      const bottomCrop =
        index === totalSlices - 1
          ? 0
          : Math.max(0, rawBottom - sliceOverlap);

      /*
        Each image displays only one horizontal part
        of the complete boy image.
      */
      sliceImage.style.clipPath =
        `inset(${topCrop}% 0 ${bottomCrop}% 0)`;

      /*
        Top slice starts first.
        Bottom slices start one by one.

        First value  = crop opening delay.
        Second value = slice removal delay.
      */
      sliceImage.style.animationDelay =
        `${0.04 + index * 0.045}s, 1.08s`;

      /*
        Alternate the horizontal reveal direction very subtly.
        Every slice stays in its exact vertical position, so no gaps appear.
      */
      const origins = ["center", "left", "center", "right"];
      sliceImage.style.setProperty(
        "--slice-origin",
        origins[index % origins.length]
      );

      slicesHost.appendChild(sliceImage);
    }
  }

/* =========================================================
   2. HERO OPENING ANIMATION TIMING
========================================================= */

let heroAnimationStarted = false;


/* =========================================================
   OUT! LETTER ERASE AND REWRITE SEQUENCE
========================================================= */

const outLetters = [
  ...document.querySelectorAll(".out-letter")
];

const playOutLetterSequence = () => {
  if (outLetters.length === 0) {
    return;
  }

  outLetters.forEach((letter) => {
    letter.classList.remove("is-erased");
  });

  const eraseOrder = [...outLetters].reverse();

  eraseOrder.forEach((letter, index) => {
    window.setTimeout(() => {
      letter.classList.add("is-erased");
    }, index * 120);
  });

  const writeStart =
    eraseOrder.length * 120 + 240;

  outLetters.forEach((letter, index) => {
    window.setTimeout(() => {
      letter.classList.remove("is-erased");
    }, writeStart + index * 120);
  });
};

/* =========================================================
   HERO MODEL SLIDER — STARTS AFTER OPENING ANIMATION
========================================================= */

const heroSlides = [
  ...document.querySelectorAll(".hero-model__slide")
];

const heroSlideButtons = [
  ...document.querySelectorAll("[data-hero-slide]")
];

const heroRailDots = [
  ...document.querySelectorAll(".hero-selector__rail i")
];

const heroCurrentNumber =
  document.querySelector("[data-hero-current]");

let heroSlideIndex = 0;
let heroSlideTimer = null;
let heroSliderStarted = false;
let heroSlideLocked = false;
let pendingHeroIndex = null;
let heroManualResumeTimer = null;

const updateHeroSelector = () => {
  if (heroCurrentNumber) {
    heroCurrentNumber.textContent =
      String(heroSlideIndex + 1).padStart(2, "0");
  }

  heroSlideButtons.forEach((button, index) => {
    const active = index === heroSlideIndex;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  heroRailDots.forEach((dot, index) => {
    dot.classList.toggle("is-active", index === heroSlideIndex);
  });
};

const showHeroSlide = (nextIndex, direction = 1) => {
  if (heroSlides.length < 2) {
    return;
  }

  const normalizedIndex =
    (nextIndex + heroSlides.length) % heroSlides.length;

  if (heroSlideLocked) {
    pendingHeroIndex = normalizedIndex;
    return;
  }

  if (normalizedIndex === heroSlideIndex) {
    updateHeroSelector();
    return;
  }

  const currentSlide = heroSlides[heroSlideIndex];
  const nextSlide = heroSlides[normalizedIndex];

  heroSlideLocked = true;

  currentSlide.classList.add(
    direction >= 0 ? "is-leaving-left" : "is-leaving-right"
  );

  nextSlide.classList.add(
    direction >= 0 ? "is-entering-left" : "is-entering-right"
  );

  nextSlide.getBoundingClientRect();

  currentSlide.classList.remove("is-active");
  nextSlide.classList.add("is-active");
  nextSlide.classList.remove(
    "is-entering-left",
    "is-entering-right"
  );

  heroSlideIndex = normalizedIndex;
  updateHeroSelector();

  window.setTimeout(() => {
    currentSlide.classList.remove(
      "is-leaving-left",
      "is-leaving-right"
    );

    heroSlideLocked = false;

    if (pendingHeroIndex !== null) {
      const queuedIndex = pendingHeroIndex;
      pendingHeroIndex = null;

      if (queuedIndex !== heroSlideIndex) {
        const queuedDirection = queuedIndex >= heroSlideIndex ? 1 : -1;
        showHeroSlide(queuedIndex, queuedDirection);
      }
    }
  }, 860);
};

const restartHeroSlider = () => {
  if (heroSlideTimer) {
    window.clearInterval(heroSlideTimer);
  }

  if (!heroSliderStarted || heroSlides.length < 2) {
    return;
  }

  heroSlideTimer = window.setInterval(() => {
    if (document.visibilityState === "visible") {
      showHeroSlide(heroSlideIndex + 1, 1);
    }
  }, 4500);
};

/* =========================================================
   HERO SLIDER START WITH OPTIONAL SHORT HOLD ON RETURN
========================================================= */
const startHeroSlider = (options = {}) => {
  if (heroSliderStarted || heroSlides.length < 2) {
    return;
  }

  heroSliderStarted = true;
  updateHeroSelector();

  /*
    First visit keeps the completed first design on screen longer.
    Return visits use a short hold so rotation starts after ~1–2s total.
  */
  const initialHoldMs = Number(options.initialHoldMs ?? 3800);

  window.setTimeout(() => {
    showHeroSlide(1, 1);
    restartHeroSlider();
  }, initialHoldMs);
};


heroSlideButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const requestedIndex = Number(button.dataset.heroSlide);

    if (!Number.isInteger(requestedIndex)) {
      return;
    }

    if (heroSlideTimer) {
      window.clearInterval(heroSlideTimer);
      heroSlideTimer = null;
    }

    if (heroManualResumeTimer) {
      window.clearTimeout(heroManualResumeTimer);
    }

    const direction = requestedIndex >= heroSlideIndex ? 1 : -1;
    showHeroSlide(requestedIndex, direction);

    heroManualResumeTimer = window.setTimeout(() => {
      restartHeroSlider();
    }, 8000);
  });
});



/* =========================================================
   HOME INTRO ONCE + MEN IMAGE ROTATE ONLY ON RETURN
========================================================= */
/* Keep your existing animation timing below */
const markIntroSeen = () => {
  window.__flexHomeIntroSeen = true;
};

const startHeroAnimation = () => {
  if (heroAnimationStarted) {
    return;
  }

  heroAnimationStarted = true;
/* =========================================================
   RETURN VISIT: FREEZE WORDS + ONLY ROTATE MEN IMAGES
========================================================= */
  if (skipFullIntro) {
    // Freeze DRESS BOLD / FOR EVERY SEASON / MADE FOR EVERY MOMENT!
    body.classList.add("home-intro-skip");

    body.classList.add(
      "is-ready",
      "intro-start",
      "phase-nav",
      "phase-settle",
      "phase-text",
      "phase-complete"
    );

    /* Hide any residual crop slices if present */
    if (slicesHost) {
      slicesHost.innerHTML = "";
      slicesHost.setAttribute("aria-hidden", "true");
      slicesHost.style.display = "none";
    }

    /* Keep MOMENT! letters fully visible (no erase/rewrite) */
    document.querySelectorAll(".out-letter").forEach((letter) => {
      letter.classList.remove("is-erased");
    });

    updateHeroSelector();

    /* Delay ~1.5s, then only rotate the men images (same size / position) */
    window.setTimeout(() => {
      startHeroSlider({ initialHoldMs: 0 });
    }, 1500);

    return;
  }

  /* First visit / hard refresh: full opening animation unchanged */
  window.setTimeout(() => {
    body.classList.add("is-ready");

    window.setTimeout(() => {
      body.classList.add("intro-start");
    }, 100);

    window.setTimeout(() => {
      body.classList.add("phase-nav");
    }, 1500);

    window.setTimeout(() => {
      body.classList.add("phase-settle");
    }, 1850);

    window.setTimeout(() => {
      body.classList.add("phase-text");
    }, 2600);

    window.setTimeout(() => {
      body.classList.add("phase-complete");
      markIntroSeen();
      playOutLetterSequence();
      startHeroSlider();
    }, 3500);
  }, 100);
};

if (document.readyState === "complete") {
  startHeroAnimation();
} else {
  window.addEventListener("load", startHeroAnimation, {
    once: true
  });
}

 

  /* =========================================================
     4. SCROLL REVEAL ANIMATION
  ========================================================= */

  const revealItems = [
    ...document.querySelectorAll(
      ".reveal-up, .reveal-card"
    )
  ];

  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            return;
          }

          entry.target.classList.add("in-view");
          revealObserver.unobserve(entry.target);
        });
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -8% 0px"
      }
    );

    revealItems.forEach((item, index) => {
      /*
        Hero elements use the special timed animation.
        Do not reveal them using IntersectionObserver.
      */
      if (item.closest(".hero")) {
        return;
      }

      item.style.transitionDelay =
        `${Math.min(index % 4, 3) * 70}ms`;

      revealObserver.observe(item);
    });
  } else {
    /*
      Fallback for older browsers.
    */
    revealItems.forEach((item) => {
      if (!item.closest(".hero")) {
        item.classList.add("in-view");
      }
    });
  }


  /* =========================================================
     5. HERO CURSOR MOVEMENT REMOVED
  ========================================================= */

  /*
    No pointermove or mousemove effect is added to the boy.

    After the opening animation finishes, the boy remains
    in the same fixed position.
  */


  /* =========================================================
     6. STORY SECTION FLOAT ANIMATION
  ========================================================= */

  const floatItems = [
    ...document.querySelectorAll("[data-float]")
  ];

  const updateFloats = () => {
    floatItems.forEach((item) => {
      const rect = item.getBoundingClientRect();

      const center =
        rect.top +
        rect.height / 2 -
        window.innerHeight / 2;

      const amount =
        Number(item.dataset.float || 0);

      const movement = center * amount;

      const centerTransform =
        item.classList.contains("story__media--center")
          ? "translateX(-50%) "
          : "";

      item.style.transform =
        `${centerTransform}translateY(${movement}px)`;
    });
  };

  if (floatItems.length > 0) {
    updateFloats();

    window.addEventListener("scroll", updateFloats, {
      passive: true
    });

    window.addEventListener("resize", updateFloats);
  }


  /* =========================================================
     7. EDITORIAL CARD 3D TILT
  ========================================================= */

  const tiltCards = [
    ...document.querySelectorAll("[data-tilt]")
  ];

  const supportsFinePointer =
    window.matchMedia("(pointer: fine)").matches;

  if (supportsFinePointer) {
    tiltCards.forEach((card) => {
      card.addEventListener("pointermove", (event) => {
        const rect = card.getBoundingClientRect();

        const rotateX =
          -(
            (event.clientY - rect.top) /
              rect.height -
            0.5
          ) * 4;

        const rotateY =
          (
            (event.clientX - rect.left) /
              rect.width -
            0.5
          ) * 5;

        card.style.transform =
          `perspective(1100px) ` +
          `rotateX(${rotateX}deg) ` +
          `rotateY(${rotateY}deg)`;
      });

      card.addEventListener("pointerleave", () => {
        card.style.transform = "";
      });
    });
  }


  /* =========================================================
     8. MOBILE MENU
  ========================================================= */

const menuButtons = [
  ...document.querySelectorAll("[data-menu-toggle]")
];

const mobileDrawer =
  document.querySelector(".mobile-drawer");

const setMenu = (open) => {
  body.classList.toggle("menu-open", open);

  menuButtons.forEach((button) => {
    button.setAttribute(
      "aria-expanded",
      String(open)
    );
  });

  mobileDrawer?.setAttribute(
    "aria-hidden",
    String(!open)
  );
};

menuButtons.forEach((button) => {
  button.addEventListener("click", (event) => {
    event.preventDefault();

    if (
      button.classList.contains("drawer-overlay") ||
      button.classList.contains("drawer-close")
    ) {
      setMenu(false);
      return;
    }

    setMenu(true);
  });
});

mobileDrawer
  ?.querySelectorAll("a")
  .forEach((link) => {
    link.addEventListener("click", () => {
      setMenu(false);
    });
  });


  /* =========================================================
     9. LOOKBOOK SLIDER
  ========================================================= */

  const slides = [
    ...document.querySelectorAll(".look-slide")
  ];

  const dots = [
    ...document.querySelectorAll("[data-look-dot]")
  ];

  const previousSlideButton =
    document.querySelector("[data-look-prev]");

  const nextSlideButton =
    document.querySelector("[data-look-next]");

  let slideIndex = 0;
  let slideTimer = null;

  const showSlide = (index) => {
    if (slides.length === 0) {
      return;
    }

    slideIndex =
      (index + slides.length) % slides.length;

    slides.forEach((slide, currentIndex) => {
      slide.classList.toggle(
        "is-active",
        currentIndex === slideIndex
      );
    });

    dots.forEach((dot, currentIndex) => {
      dot.classList.toggle(
        "is-active",
        currentIndex === slideIndex
      );
    });
  };

  const restartSlider = () => {
    if (slideTimer) {
      window.clearInterval(slideTimer);
    }

    if (slides.length <= 1) {
      return;
    }

    slideTimer = window.setInterval(() => {
      showSlide(slideIndex + 1);
    }, 3800);
  };

  previousSlideButton?.addEventListener(
    "click",
    () => {
      showSlide(slideIndex - 1);
      restartSlider();
    }
  );

  nextSlideButton?.addEventListener(
    "click",
    () => {
      showSlide(slideIndex + 1);
      restartSlider();
    }
  );

  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const dotIndex =
        Number(dot.dataset.lookDot);

      showSlide(dotIndex);
      restartSlider();
    });
  });

  if (slides.length > 0) {
    showSlide(0);
    restartSlider();
  }


  /* =========================================================
     10. SHOPPING CART
  ========================================================= */

  const cartDrawer =
    document.querySelector(".cart-drawer");

  const cartItemsHost =
    document.querySelector("[data-cart-items]");

  const cartTotal =
    document.querySelector("[data-cart-total]");

  const toast =
    document.querySelector(".toast");

  let cart = [];

  const rupeeToNumber = (price) => {
    return (
      Number(
        String(price).replace(/[^0-9]/g, "")
      ) || 0
    );
  };

  const updateCartCount = () => {
    document
      .querySelectorAll("[data-cart-count]")
      .forEach((element) => {
        element.textContent = String(cart.length);
      });
  };

  const calculateCartTotal = () => {
    return cart.reduce((total, item) => {
      return total + rupeeToNumber(item.price);
    }, 0);
  };

  const renderCart = () => {
    updateCartCount();

    if (!cartItemsHost) {
      return;
    }

    if (cart.length === 0) {
      cartItemsHost.innerHTML = `
        <p class="empty-cart">
          Your bag is currently empty.
        </p>
      `;
    } else {
      cartItemsHost.innerHTML = cart
        .map((item, index) => {
          return `
            <article class="cart-item">
              <img
                src="${item.image}"
                alt="${item.name}"
              >

              <div>
                <h3>${item.name}</h3>
                <p>${item.price}</p>
              </div>

              <button
                type="button"
                data-remove-item="${index}"
                aria-label="Remove ${item.name}"
              >
                ×
              </button>
            </article>
          `;
        })
        .join("");
    }

    if (cartTotal) {
      const total = calculateCartTotal();

      cartTotal.textContent =
        `₹${total.toLocaleString("en-IN")}`;
    }

    cartItemsHost
      .querySelectorAll("[data-remove-item]")
      .forEach((button) => {
        button.addEventListener("click", () => {
          const itemIndex =
            Number(button.dataset.removeItem);

          cart.splice(itemIndex, 1);
          renderCart();
        });
      });
  };


  // ADD API-RENDERED HOMEPAGE PRODUCTS TO THE EXISTING CART DRAWER
  window.flexAddHomeProduct = (product) => {
    if (!product) return;

    cart.push({
      name: product.name || "FLEX item",
      price: product.price || "₹0",
      image: product.image || ""
    });

    renderCart();
    setCart(true);

    if (toast) {
      toast.classList.add("is-visible");
      window.setTimeout(() => toast.classList.remove("is-visible"), 1600);
    }
  };

  const setCart = (open) => {
    body.classList.toggle("cart-open", open);

    cartDrawer?.setAttribute(
      "aria-hidden",
      String(!open)
    );
  };

  /* =========================================================
   HOME TOP BAR BAG → GO TO /cart PAGE (NO SIDE DRAWER)
========================================================= */
  document
    .querySelectorAll("[data-open-cart]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        setMenu(false);
        setCart(false);
        window.location.href = "/cart";
      });
    });

  document
    .querySelectorAll("[data-close-cart]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        setCart(false);
      });
    });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") {
      return;
    }

    setCart(false);
    setMenu(false);
  });

  document
    .querySelectorAll("[data-add-cart]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const productCard =
          button.closest("[data-product]");

        if (!productCard) {
          return;
        }

        const image =
          productCard
            .querySelector("img")
            ?.getAttribute("src") || "";

        const productName =
          productCard.dataset.product ||
          "FLEX item";

        const productPrice =
          productCard.dataset.price || "₹0";

        window.flexAddHomeProduct({
          name: productName,
          price: productPrice,
          image
        });
      });
    });

  renderCart();

  // OPEN THE NEW PAYMENT MODE PAGE FROM THE HOMEPAGE CART
  document
    .querySelector("[data-checkout]")
    ?.addEventListener("click", () => {
      window.location.href = "/payment";
    });


  /* =========================================================
     11. SHOP COLLECTION FILTERS
  ========================================================= */

  const filterButtons = [
    ...document.querySelectorAll("[data-filter]")
  ];

  const filterCards = [
    ...document.querySelectorAll("[data-category]")
  ];

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const selectedFilter =
        button.dataset.filter || "all";

      filterButtons.forEach((filterButton) => {
        filterButton.classList.toggle(
          "is-active",
          filterButton === button
        );
      });

      filterCards.forEach((card) => {
        const cardCategories =
          String(card.dataset.category || "")
            .split(/\s+/)
            .filter(Boolean);

        const shouldShow =
          selectedFilter === "all" ||
          cardCategories.includes(selectedFilter);

        card.hidden = !shouldShow;
      });
    });
  });

  /* =========================================================
     12. HOMEPAGE CATEGORY JUMP FILTERS
  ========================================================= */

  document
    .querySelectorAll("[data-jump-filter]")
    .forEach((link) => {
      link.addEventListener("click", () => {
        const requested = link.dataset.jumpFilter;

        window.setTimeout(() => {
          const targetButton = document.querySelector(
            `[data-filter="${requested}"]`
          );

          targetButton?.click();
        }, 350);
      });
    });

})();
