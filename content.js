/* ==========================================================================
   CONTENT.JS — all of the site's content lives in this one file.

   You can change everything here: texts, projects, images, links, colours.
   The easiest way is EDIT MODE on the site itself (press E or click "Edit"),
   then "Download content.js" and replace this file with the downloaded one.

   If you edit this file by hand:
   - keep the quotes "..." around every text
   - keep the commas , between items
   - images are paths inside the images/ folder, e.g. "images/my-poster.jpg"
   ========================================================================== */

window.SITE_CONTENT = {

  /* ---- Settings ---------------------------------------------------------- */
  settings: {
    // true  = the "Edit" button and the E shortcut are available (use on your computer)
    // false = edit mode is completely hidden (use this before you publish the site)
    // Even when true, edit mode only appears on your own computer (opened from disk or localhost).
    // To use it on the online site anyway, add ?edit to the address, e.g. yoursite.com/?edit
    editMode: true
  },

  /* ---- Colours (any CSS colour, e.g. "#FF4B1F") ---------------------------- */
  colors: {
    paper: "#F1EEE7",   // main background
    ink: "#141413",     // main text
    signal: "#FF4B1F",  // the one accent colour
    stone: "#8C877E",   // secondary text and lines
    night: "#0D0D0C"    // dark sections
  },

  /* ---- Page title & hero --------------------------------------------------- */
  meta: {
    pageTitle: "Sude — Graphic Designer",
    description: "Portfolio of Sude, graphic designer: posters, branding, typography, packaging and campaign visuals."
  },

  hero: {
    name: "Sude",
    role: "Graphic Designer",
    intro: "Posters, branding, typography, packaging and campaign visuals.",
    scrollHint: "Scroll",
    // These images fly through 3D space at the top of the page.
    images: [
      "images/work/posters-08.webp",
      "images/work/flormar-04.jpg",
      "images/work/posters-07.webp",
      "images/work/posters-01.jpg",
      "images/work/dior-dune-02.jpg",
      "images/work/posters-09.webp",
      "images/work/posters-04.jpg",
      "images/work/social-02.jpg",
      "images/work/posters-02.jpg",
      "images/work/fizzo-02.jpg",
      "images/work/posters-05.jpg",
      "images/work/posters-03.jpg",
      "images/work/catalog-06.jpg",
      "images/work/posters-06.jpg",
      "images/work/flormar-03.jpg",
      "images/work/social-03.jpg",
      "images/work/dior-dune-04.jpg",
      "images/work/fizzo-05.jpg"
    ]
  },

  /* ---- Statement (dark section, words light up one by one) ------------------ */
  statement: {
    text: "I turn ideas, emotions and messages into posters, campaigns and brands that make people stop and look twice."
  },

  /* ---- Work ring (3D ring of all your project images, before the list) ------ */
  ring: {
    title: "Selected work"
  },

  /* ---- Projects ------------------------------------------------------------ */
  projectsSection: {
    title: "Projects",
    allLabel: "All",
    closeLabel: "Close",
    nextLabel: "Next project"
  },

  // The filter buttons. A project's "category" should match one of these.
  categories: ["Campaign", "Branding", "Editorial", "Poster", "Social Media"],

  projects: [
    {
      title: "Flormar Creative Campaign",
      category: "Campaign",
      year: "2026",
      text: "An independent art direction study exploring a contemporary reinterpretation of Flormar’s brand identity. Through unconventional visual storytelling, bold compositions and a fashion-oriented aesthetic, the campaign challenges traditional beauty advertising conventions while exploring new ways to present the brand’s products and visual language.",
      cover: "images/work/flormar-04.jpg",
      images: ["images/work/flormar-01.jpg", "images/work/flormar-05.jpg", "images/work/flormar-03.jpg","images/work/flormar-07.jpg", "images/work/flormar-08.jpg"]
    },
    {
      title: "Dior Dune: AI Visual Perfume Campaign",
      category: "Campaign",
      year: "2026",
      text: "A scent synthesized through code. An experimental visual campaign translating Dior Dune’s contrasts into hyper-realistic digital textures generated entirely with AI.",
      cover: "images/work/dior-dune-02.jpg",
      images: ["images/work/dior-dune-03.jpg", "images/work/dior-dune-04.jpg", "images/work/dior-dune-05.jpg", "images/work/dior-dune-01.jpg"]
    },
    {
      title: "Fizzo Brand Identity",
      category: "Branding",
      year: "2026",
      text: "FIZZO is a playful sparkling soda packaging design project that combines bold branding, character illustration, and vibrant colours to create a fun and memorable beverage identity.",
      cover: "images/work/fizzo-02.jpg",
      images: ["images/work/fizzo-01.jpg", "images/work/fizzo-04.gif", "images/work/fizzo-05.jpg", "images/work/fizzo-06.jpg", "images/work/fizzo-08.jpg"]
    },
    {
      title: "Catalog Design",
      category: "Editorial",
      year: "2026",
      text: "A catalog layout for an interior and furniture collection.",
      cover: "images/work/catalog-01.jpg",
      images: ["images/work/catalog-02.jpg", "images/work/catalog-03.jpg", "images/work/catalog-04.jpg", "images/work/catalog-05.jpg", "images/work/catalog-06.jpg"]
    },
    {
      title: "Posters",
      category: "Poster",
      year: "2026",
      text: "A collection of digital posters combining digital illustration and photo manipulation in Adobe Photoshop. Each piece explores visual storytelling through the interplay of imagery, texture, color, and composition.",
      cover: "images/work/posters-08.webp",
      images: ["images/work/posters-07.webp", "images/work/posters-09.webp", "images/work/posters-01.jpg", "images/work/posters-02.jpg", "images/work/posters-03.jpg", "images/work/posters-04.jpg", "images/work/posters-05.jpg", "images/work/posters-06.jpg"]
    },
    {
      title: "Social Media",
      category: "Social Media",
      year: "2026",
      text: "Social media posts for food brands.",
      cover: "images/work/social-02.jpg",
      images: ["images/work/social-01.jpg", "images/work/social-03.jpg"]
    }
  ],
  /* ---- About --------------------------------------------------------------- */
  about: {
    title: "Hi, I'm Sude.",
    bio: "I'm a multidisciplinary designer who uses design to carry ideas, emotions and messages. I studied Art Education (painting) at Marmara University, then trained in graphic design, motion design and video effects.",
    photo: "images/portrait.jpg",
    photoAlt: "Portrait of Sude, chin resting on her hand",
    skillsTitle: "Skills",
    skills: ["Art direction", "Campaign visuals", "Brand identity", "Packaging", "Poster design", "Editorial design", "Social media visuals", "Motion design", "Video effects"],
    toolsTitle: "Tools",
    tools: ["Adobe Illustrator", "Adobe Photoshop", "Adobe InDesign", "Figma"]
  },

  /* ---- Contact ------------------------------------------------------------- */
  contact: {
    title: "Let's make something worth looking at.",
    email: "sudegul4@gmail.com",
    links: [
      { label: "Instagram", url: "https://www.instagram.com/sude_rdogan/" },
      { label: "Behance", url: "https://www.behance.net/sudeerdoan4" }
    ],
    footer: "© Sude"
  }
};
