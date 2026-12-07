/*
 * ============================================================
 *  SITE CONTENT: edit this file to change what the site says.
 * ============================================================
 *
 *  Each "land" is a section of the site (an area of the village).
 *  Each "item" inside a land is one house.
 *
 *  - Up to 6 lands are shown (one per spot on the map).
 *  - 3 to 6 items per land looks best.
 *  - `subtitle` and `body` are HTML, so you can use <p>, <em>, <a href="...">, <img>, etc.
 *  - `links` become buttons at the bottom of the item.
 *    Links like "#/research/2" walk to another house (land id / house number, counting from 0).
 *
 *  The order of lands sets where they appear on the map:
 *    1 top-left · 2 top · 3 top-right · 4 bottom-right · 5 bottom · 6 bottom-left
 */

window.SITE = {
  name: "Audrey Oliver",
  tagline: "Ph.D. student in Computational Science · San Diego State University & UC Irvine",

  // Guided tour shown on a first visit (and from the "Tour" button).
  // target: "walker", "tabs", "plain" or "monitor". text can contain HTML.
  tour: [
    {
      target: "walker",
      title: "Hi, I'm Audrey!",
      text: "Welcome to my research village. Click a land or a house to explore, and I'll walk over and tell you about it.",
    },
    {
      target: "tabs",
      title: "Jump to a section",
      text: "Use the tabs at the top to go straight to Research, Publications, Teaching & Service, Awards, News, or Home.",
    },
    {
      target: "plain",
      title: "Prefer plain text?",
      text: "Plain view shows everything as a simple page you can scroll or print. The tabs work there too.",
    },
    {
      target: "monitor",
      title: "There's an outbreak in the village",
      text: "Mosquitoes are spreading dengue between villagers. Open the outbreak monitor to watch the epidemic, follow R<sub>t</sub> estimated with my vector-borne method, and change the settings.",
    },
  ],

  lands: [
    // ------------------------------------------------------------------ RESEARCH
    {
      id: "research",
      name: "Research",
      color: "#cdeac0",
      roof: "#3a7d44",
      blurb:
        "I use math to help create better outcomes in patient care, public health, and the communities most affected by disease: from within-host models of drug treatment to population-level models of how disease spreads. Currently, my work focuses on vector-borne diseases like dengue.",
      items: [
        {
          title: "Disease Surveillance & Data-Driven Modeling",
          subtitle: "Current project",
          tags: ["Machine learning", "Time-series reconstruction", "Climate data"],
          body:
            "<p>Reliable disease surveillance is essential for understanding outbreaks, yet many public health agencies report disease cases weekly or monthly rather than daily. I develop machine-learning methods that reconstruct high-resolution disease incidence from sparse surveillance records while incorporating climate and environmental information.</p><p>These approaches improve outbreak monitoring, enable more accurate epidemiological analyses, and provide higher-resolution datasets for regions where surveillance data are limited.</p>",
          links: [{ label: "Related manuscript", url: "#/publications/0" }],
        },
        {
          title: "Vector-Borne Disease Transmission",
          subtitle: "Current project",
          tags: ["Rₜ estimation", "Compartmental models", "Dengue"],
          body:
            "<p>Unlike diseases that spread directly from person to person, vector-borne diseases such as dengue fever involve interactions between humans and mosquito populations. I develop mathematical frameworks that better represent these transmission dynamics.</p><p>This work includes data-driven methods for estimating the effective reproduction number (R<sub>t</sub>) that explicitly incorporate mosquito–human transmission, improving outbreak assessment and the evaluation of public health interventions.</p><p>The little outbreak running in this village is a (very) toy version of mosquito–human transmission.</p>",
          links: [{ label: "Related manuscript", url: "#/publications/0" }],
        },
        {
          title: "Dengue Treatment Deserts in Nepal",
          subtitle: "Current project",
          tags: ["Spatial statistics", "GIS", "Healthcare access", "Climate data"],
          body:
            "<p>Timely diagnosis and care are critical for reducing severe dengue outcomes, but access to treatment is uneven across regions. This project identifies dengue treatment deserts in Nepal: areas where dengue burden is high but access to healthcare facilities is limited.</p><p>By combining spatial analysis of disease burden with travel times to care, including how precipitation disrupts travel, this work aims to highlight underserved communities and inform where public health resources are most needed.</p>",
          links: [{ label: "Related manuscript", url: "#/publications/1" }],
        },
        {
          title: "Pharmacodynamic Modeling of ART and Drug Resistance",
          subtitle: "Previous research · M.S.",
          tags: ["HIV", "Pharmacodynamics", "Drug resistance", "Sensitivity analysis"],
          body:
            "<p>During my Master's, I developed models of HIV infection dynamics and treatment response. This work provided much of the mathematical modeling foundation that continues to inform my current research!</p><ul><li>Built and simulated mathematical and data-driven models to evaluate pharmacodynamic effects of antiretroviral therapies on viral suppression and resistance dynamics.</li><li>Conducted sensitivity analyses and parameter sweeps to assess model behavior under varying biological and treatment conditions.</li></ul>",
          links: [
            { label: "Manuscript: HIV in the brain", url: "#/publications/2" },
            { label: "Manuscript: latent HIV", url: "#/publications/3" },
          ],
        },
        {
          title: "Simulation and Visualization of HIV Treatment Strategies",
          subtitle: "Previous research · M.S.",
          tags: ["HIV", "Simulation pipelines", "Tableau", "Data visualization"],
          body:
            "<ul><li>Simulated thousands of treatment combinations across multi-drug regimens and analyzed outcomes using structured experimental pipelines.</li><li>Developed an interactive Tableau dashboard to support exploratory analysis and stakeholder-facing visualization of model results.</li></ul>",
          links: [],
        },
        {
          title: "Quantitative Methods",
          subtitle: "My modeling toolbox",
          tags: ["R", "Python"],
          body:
            "<ul><li>Mathematical and compartmental modeling</li><li>Ordinary differential equation (ODE) models</li><li>Machine learning and statistical modeling</li><li>Disease surveillance and time-series reconstruction</li><li>Reproduction number estimation</li><li>Spatial statistics and GIS</li><li>Remote sensing and environmental data analysis</li><li>Sensitivity analysis and uncertainty quantification</li><li>Reproducible computational workflows in R and Python</li></ul>",
          links: [],
        },
      ],
    },

    // ------------------------------------------------------------------ PUBLICATIONS
    {
      id: "publications",
      name: "Publications",
      color: "#f6e7c1",
      roof: "#9c6644",
      blurb: "Manuscripts on dengue and HIV modeling. Each house is one manuscript.",
      items: [
        {
          title:
            "Climate-Driven Dengue Reproduction Numbers via Machine-Learning Reconstruction of High-Resolution Incidence from Sparse Surveillance",
          subtitle: "<strong>A. Oliver</strong>, S. Shen, N.K. Vaidya",
          tags: ["Submitted", "Dengue"],
          body: "",
          links: [
            { label: "Project: Surveillance", url: "#/research/0" },
            { label: "Project: Transmission", url: "#/research/1" },
          ],
        },
        {
          title: "Identifying Climate-Informed Treatment Deserts for Dengue Fever in Nepal",
          subtitle: "<strong>A. Oliver</strong>, S. Shen, N.K. Vaidya",
          tags: ["In preparation", "Dengue"],
          body: "",
          links: [{ label: "Project: Treatment deserts", url: "#/research/2" }],
        },
        {
          title: "Modeling Pharmacodynamics of ART for HIV Infection in the Brain",
          subtitle: "<strong>A. Oliver</strong>, N.K. Vaidya",
          tags: ["In preparation", "HIV"],
          body: "",
          links: [{ label: "Project: HIV modeling", url: "#/research/3" }],
        },
        {
          title: "Pharmacodynamic Modeling of ART Resistance in Latent HIV Infection",
          // Author order not settled yet (matches the old site, which hid it too).
          subtitle: "",
          tags: ["In preparation", "HIV"],
          body: "",
          links: [{ label: "Project: HIV modeling", url: "#/research/3" }],
        },
      ],
    },

    // ------------------------------------------------------------------ TEACHING & SERVICE
    {
      id: "teaching",
      name: "Teaching & Service",
      color: "#ffd6a5",
      roof: "#c8553d",
      blurb: "Teaching, mentoring, and helping build the computational science community at SDSU.",
      items: [
        {
          title: "Programming in Mathematics (Math 340)",
          subtitle: "Teaching Assistant · San Diego State University · Spring 2024, Fall 2024, Spring 2025, Fall 2026",
          tags: ["Python", "Numerical methods", "Nonlinear dynamics", "Cubic splines", "Activation functions", "Symbolic computation"],
          body:
            "<p>An upper-division undergraduate course in mathematical programming. I lead weekly laboratory sections and develop structured Jupyter notebook exercises that reinforce lecture material, connecting analytical concepts with hands-on computational experimentation.</p><p><em>Polished lab materials coming soon.</em></p>",
          links: [],
        },
        {
          title: "SIAM SDSU Student Chapter",
          subtitle: "Treasurer · since Sept 2024",
          tags: ["Leadership", "Funding"],
          body:
            "<p>As Treasurer of the SIAM SDSU Student Chapter, I manage our organization's budget and secure funding for events throughout the academic year to promote a fun, productive, and useful organization for students.</p><p>In April 2025, I wrote a proposal to the SDSU Student Success Fee that was awarded <strong>$19,967</strong>, covering all expenses for 13 undergraduate and graduate chapter members to attend JMM 2026.</p>",
          links: [{ label: "News: funding awarded", url: "#/news/1" }],
        },
      ],
    },

    // ------------------------------------------------------------------ AWARDS
    {
      id: "awards",
      name: "Awards",
      color: "#e4dcf5",
      roof: "#6a4c93",
      blurb: "Recognition for research and service.",
      items: [
        {
          title: "CSRC Alumni Award",
          subtitle: "ACSESS 2025 · Computational Science Research Center, SDSU",
          tags: ["Research"],
          body:
            "<p>Awarded for my project at ACSESS 2025, evaluated by faculty and industry collaborators across three components: a concise 5-minute presentation, a 1-minute blitz talk, and a poster session.</p>",
          links: [{ label: "News: ACSESS 2025", url: "#/news/2" }],
        },
        {
          title: "Raymond Moberly Outstanding Service Award",
          subtitle: "ACSESS 2025 · Faculty nominated",
          tags: ["Service", "Mentorship"],
          body:
            "<p>Given for exceptional service and mentorship in the Computational Science and Engineering community at SDSU, honoring academic excellence and impactful student and community engagement.</p>",
          links: [{ label: "News: ACSESS 2025", url: "#/news/2" }],
        },
        {
          title: "Women in Computational Science and Engineering Award",
          subtitle: "ACSESS 2024",
          tags: ["Research"],
          body:
            "<p>Recognizes outstanding performance and dedication to research as a woman in engineering and science. Awarded for my project on HIV infection in the brain, evaluated through a presentation, blitz talk, and poster session.</p>",
          links: [{ label: "News: ACSESS 2024", url: "#/news/4" }],
        },
      ],
    },

    // ------------------------------------------------------------------ NEWS
    {
      id: "news",
      name: "News",
      color: "#f3d9ee",
      roof: "#8e4585",
      blurb: "Talks, milestones, and updates.",
      items: [
        {
          title: "JMM 2026 talk",
          subtitle: "Jan 5, 2026",
          tags: ["Talk", "Dengue"],
          body:
            '<img src="assets/images/news/JMM2026_Presentation.jpg" alt="Audrey presenting at the Joint Mathematics Meetings 2026" loading="lazy"><p>Presented <em>“Framework for Data-Driven Modeling to Estimate Reproduction Numbers…”</em> at <strong>JMM 2026</strong>. I shared results on reconstructing daily dengue incidence from weekly reports and using the reconstructed series for reproduction-number estimation.</p>',
          links: [],
        },
        {
          title: "Funding for the SIAM SDSU Student Chapter",
          subtitle: "Apr 30, 2025",
          tags: ["Service"],
          body:
            "<p>The SIAM SDSU Student Chapter received funding to attend JMM 2026! As treasurer, I submitted a proposal to the SDSU Student Success Fee, and we were awarded $19,967. This supports 13 students in the organization (undergraduates and graduates) in attending JMM 2026, with all expenses covered, to contribute to their university experience and professional development!</p>",
          links: [],
        },
        {
          title: "ACSESS 2025: two awards",
          subtitle: "Mar 21, 2025",
          tags: ["Talk", "Award"],
          body:
            '<img src="assets/images/news/ACSESS_2025_Award.jpg" alt="Audrey receiving awards at ACSESS 2025" loading="lazy"><p>Presented <em>“Framework for Data-Driven Modeling to Estimate Reproduction Numbers, the Most Critical Epidemic Thresholds, of Air-Borne and Vector-Borne Diseases”</em> at <strong>ACSESS 2025</strong>, sharing early results on reconstructing daily dengue incidence from weekly reports.</p><p>I had the honor of receiving two awards: the <strong>CSRC Alumni Award</strong> and the <strong>Raymond Moberly Outstanding Service Award</strong>.</p>',
          links: [{ label: "See awards", url: "#/awards" }],
        },
        {
          title: "I started my PhD!",
          subtitle: "Aug 20, 2024",
          tags: ["Milestone"],
          body:
            "<p>After finishing my Master's in May, I began my PhD in Computational Science. Through this joint program between San Diego State University and the University of California, Irvine, I'm excited to work across departments to use my background in mathematical modeling in public health.</p>",
          links: [],
        },
        {
          title: "ACSESS 2024: HIV in the brain",
          subtitle: "Mar 21, 2024",
          tags: ["Talk", "Award", "HIV"],
          body:
            '<img src="assets/images/news/ACSESS_2024_Award.jpg" alt="Audrey with her poster on HIV infection in the brain at ACSESS 2024, holding her award" loading="lazy"><p>Presented <em>“Mathematical Models for HIV Infection in the Brain: Implications for Treatment Regimens”</em> at <strong>ACSESS 2024</strong>: two projects on HIV infection in the blood and brain, coupled via the blood–brain barrier, alongside an interactive dashboard to help choose the optimal combination of antiretroviral drugs.</p><p>I received the <strong>Women in Computational Science and Engineering Award</strong>.</p>',
          links: [],
        },
        {
          title: "My first JMM talk",
          subtitle: "Jan 6, 2024",
          tags: ["Talk", "HIV"],
          body:
            '<img src="assets/images/news/Moscone_2024.jpg" alt="Moscone Center in San Francisco, JMM 2024" loading="lazy"><p>I presented <em>“Mathematical Models for HIV Infection in the Brain”</em> at <strong>JMM 2024</strong> in San Francisco, California. This was my first talk at a major conference and was very exciting (and nerve-wracking).</p>',
          links: [],
        },
      ],
    },

    // ------------------------------------------------------------------ HOME
    {
      id: "about",
      name: "Home",
      color: "#fff1b8",
      roof: "#d1495b",
      blurb: "Who I am, my CV, and how to reach me.",
      items: [
        {
          title: "About me",
          subtitle: "Ph.D. Student in Computational Science · San Diego State University & UC Irvine",
          tags: [],
          body:
            '<img class="portrait" src="assets/images/headshot.jpg" alt="Headshot of Audrey Oliver"><p>Hi, I\'m Audrey! My research interests lie in using math to help create better outcomes, whether that\'s in patient care, public health, or the communities most affected by disease. Sometimes that means within-host models that incorporate pharmacodynamics to improve treatment strategies; other times it means population-level models that capture how disease spreads across space and time. Anywhere mathematical modeling can help us understand and respond to infectious diseases is where I want to be!</p><p>Currently, I\'m working to fill in gaps in sparse dengue surveillance data, better understand how infection passes between humans and mosquitoes, and identify communities that face barriers to reaching treatment.</p>',
          links: [{ label: "My research", url: "#/research" }],
        },
        {
          title: "CV",
          subtitle: "Curriculum vitae (PDF)",
          tags: [],
          body: "<p>Download my full CV below.</p>",
          links: [{ label: "Download CV (PDF)", url: "assets/files/CV_Oliver.pdf" }],
        },
        {
          title: "Contact",
          subtitle: "San Diego & Irvine, California",
          tags: [],
          body:
            '<p>I\'m always happy to talk about research collaborations, internships, or anything related to mathematical modeling of infectious diseases!</p><p><strong>Email:</strong> <a href="mailto:akoliver@sdsu.edu">akoliver@sdsu.edu</a><br><strong>Alternate:</strong> <a href="mailto:audreyko@uci.edu">audreyko@uci.edu</a></p>',
          links: [
            { label: "Email", url: "mailto:akoliver@sdsu.edu" },
            { label: "LinkedIn", url: "https://www.linkedin.com/in/akoliver" },
            { label: "GitHub", url: "https://github.com/audreyoliver" },
          ],
        },
      ],
    },
  ],
};
