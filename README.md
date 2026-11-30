# BLISHOT

אתר הסטודיו לפרסומות AI. NO CAMERA. NO LIMITS.

## הרצה מקומית

```bash
npm install
npm run dev
```

## בנייה לפרודקשן

```bash
npm run build   # הפלט בתיקייה dist
```

מוכן לפריסה ב-Vercel או Netlify (ההגדרות ב-`vercel.json` וב-`netlify.toml`).

## עריכה

- פרטי קשר (וואטסאפ, מייל, אינסטגרם): `src/config.js`
- תוכן ומלל: `index.html`
- המלצות: באזור `kind-words` ב-`index.html`, מסירים את `hidden` וממלאים
- הסרטונים לאתר: `public/media` (נוצרים מהמקורות עם `npm run media`, שמצפה לתיקייה `video/` עם הקבצים המקוריים)
