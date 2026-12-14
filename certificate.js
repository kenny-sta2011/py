// Draws the certificate. The same drawing is used on screen, for download and for print.
function certificateSVG(name, topics, date) {
  const text = (x, y, size, color, words, extra = "") =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="middle" ${extra}>${words}</text>`;
  const navy = "#10264a";
  const gold = "#c4982f";
  const script = `font-style="italic" font-family="'Dancing Script','Brush Script MT','Segoe Script',cursive"`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1130" width="1600" height="1130" font-family="Georgia, 'DejaVu Serif', serif">
  <rect width="1600" height="1130" fill="#fffdf8"/>
  <rect width="1600" height="250" fill="${navy}"/>
  <rect y="250" width="1600" height="12" fill="${gold}"/>
  <rect y="1070" width="1600" height="60" fill="${navy}"/>
  <rect y="1058" width="1600" height="12" fill="${gold}"/>
  <rect x="40" y="40" width="1520" height="1050" fill="none" stroke="${gold}" stroke-width="3"/>
  ${text(800, 145, 92, "#e6c26a", "CERTIFICATE", 'letter-spacing="16"')}
  ${text(800, 207, 30, "#ffffff", "OF COMPLETION", 'letter-spacing="10"')}
  ${text(800, 355, 30, navy, "This certificate is proudly presented to")}
  ${text(800, 455, 68, navy, name, 'font-weight="bold"')}
  <path d="M330 490H1270" stroke="${gold}" stroke-width="3"/>
  ${text(800, 565, 30, navy, "for successfully completing the Introductory Level of")}
  ${text(800, 635, 46, gold, "Python Programming", 'font-weight="bold"')}
  ${topics.map((line, i) => text(800, 700 + i * 42, 27, "#44516b", line)).join("")}

  <path d="M760 885L725 1010L765 990L790 1025L815 900Z" fill="${navy}"/>
  <path d="M840 885L875 1010L835 990L810 1025L785 900Z" fill="${navy}"/>
  <circle cx="800" cy="875" r="78" fill="${gold}"/>
  <circle cx="800" cy="875" r="62" fill="none" stroke="#fffdf8" stroke-width="3"/>
  <path d="M800 835L810 863H840L816 881L825 910L800 893L775 910L784 881L760 863H790Z" fill="#fffdf8"/>

  ${text(350, 945, 30, navy, date)}
  <path d="M180 965H520" stroke="${navy}" stroke-width="2"/>
  ${text(350, 1005, 24, navy, "Date")}
  ${text(1250, 945, 66, navy, "Daniel", script)}
  <path d="M1080 965H1420" stroke="${navy}" stroke-width="2"/>
  ${text(1250, 1005, 24, navy, "Tutor")}
</svg>`;
}
