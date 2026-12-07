# Research webpage: the village

An interactive personal research site. Each **land** in the village is a section (Research, Publications, Teaching…), and each **house** is one item in it. Click a land or house and a little person in a lab coat walks over and opens the details.

A toy agent-based **dengue model** runs in the background: mosquitoes bite villagers and spread the virus, and villagers change color (susceptible → exposed → infectious → recovered). The outbreak monitor in the bottom-left shows the epidemic and a live Rₜ estimate, with sliders for the number of mosquitoes, the biting rate, and the human and mosquito serial intervals.

### The dengue model

- **Villagers (40):** S → E (3–5 s) → I (8–12 s) → R (25–40 s) → S.
- **Mosquitoes (18 by default):** S → E (2.5–4 s) → I. Each lives 22–40 s, then is replaced by a new susceptible mosquito at a pond or water container.
- **Transmission:** only through bites (a 3–6 s cooldown between bites, scaled by the biting-rate slider). An infectious bite infects with probability 0.75 in either direction.
- **Imported cases:** if nothing is infected for 14 s, a "traveler" brings a new case.
- **Rₜ:** the vector-borne renewal method from the RfRt project (`code/src/rt/vb_rt.py`), ported to JavaScript and checked against the Python on Taiwan 2023 (agreement to about 1e-7). Each second counts as one day. Expected cases are λₜ = R_MH R_HM Σₛ Σₖ w_M(s) w_H(k) N₍ₜ₋ₛ₋ₖ₎, and R = √(R_MH R_HM) is fitted by Poisson maximum likelihood over a 35-day window (from day 8) of daily cases by symptom onset, imported cases included, with a profile-likelihood 95% CI. Both serial intervals are gammas set by sliders (defaults as in the paper: human mean 5, SD 4; mosquito mean 3, SD 3). The monitor also shows the intervals actually observed in the village.

The Rt math lives in `js/epi.js`. The agents and the monitor are in the "Toy dengue model" section of `js/village.js`.

There's no build step, so it's plain HTML, CSS and JavaScript.

## Files

```
index.html        page skeleton
css/style.css     all styling
js/content.js     ← ALL YOUR CONTENT LIVES HERE
js/epi.js         vector-borne Rt estimator (port of vb_rt.py)
js/village.js     map drawing, walker, dengue simulation, outbreak monitor
```

## Editing content

Open `js/content.js`. Each land has a name, colors, a blurb and a list of `items` (houses). Adding an item to the list adds a house to the map automatically. `body` and `subtitle` accept HTML.

- The guided tour shown to first-time visitors is the `tour` list at the top of `js/content.js`. It appears once per browser; the **Tour** button in the top bar shows it again.
- Up to **6 lands** (one per map spot). 3–6 houses per land looks best.
- To link to a file (like your CV), put it in the folder (for example `files/cv.pdf`) and use `url: "files/cv.pdf"`.
- Every land and house has a shareable link: `#/research`, `#/research/1` (the number is the house's position, starting at 0).

## Viewing locally

Double-click `index.html`, or run a local server from this folder:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Publishing on GitHub Pages

1. Create a repo on GitHub. Name it `<your-username>.github.io` to get the URL `https://<your-username>.github.io`; any other name is served at `https://<your-username>.github.io/<repo-name>`.
2. Push this folder:
   ```sh
   git init
   git add .
   git commit -m "First version of the village"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / root**. The site goes live in a minute or two.

## Accessibility

- **Plain view** (top-right button, or the "skip" link for keyboard users) shows all content as a normal text page.
- Houses and signs can be reached with Tab and opened with Enter. Esc closes the panel.
- If the visitor's system asks for reduced motion, the walker jumps instead of walking and the simulation starts paused.
