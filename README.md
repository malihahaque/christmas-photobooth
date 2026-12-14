# Under the Mistletoe — Christmas 2026
A static, mobile-friendly Christmas party photobooth. No npm install, API keys or backend required. Three-shot countdown, front/rear camera selection, filters, frames, PNG downloads. Images are kept in browser memory, not uploaded or saved across refreshes. Google Fonts is optional; fallback fonts work offline.

## Local preview
Open the extracted folder in VS Code. Use Live Server extension (Open with Live Server on index.html) or run `python3 -m http.server 8000` and visit http://localhost:8000. Camera access needs localhost or HTTPS. Allow camera permissions when prompted.

## Git and Netlify
Create an empty GitHub repository, then run in the extracted folder:
```
git init
git add .
git commit -m "Create Christmas photobooth"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```
In Netlify choose Add new project / Import an existing project, select GitHub and your repository. No build command; publish directory `.` (netlify.toml already sets this). Deploy, then share the HTTPS URL. On phones open it in Safari or Chrome rather than an embedded social media browser if camera access fails.

## Customisation
Edit index.html for party text; style.css for colors; app.js for downloadable strip text and palettes. No shared gallery is included; each guest downloads their own strip.
