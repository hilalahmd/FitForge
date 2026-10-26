const fs = require('fs');
const path = 'frontend/src/features/client/pages/ProgressTrackerPage.jsx';
let c = fs.readFileSync(path, 'utf8');

c = c.replace(/#5a7a00/g, '#0B0B0C');
c = c.replace(/#3a5a00/g, '#1E2024');
c = c.replace(/linear-gradient\(135deg, #C4F135, #a3d625\)/g, '#0B0B0C');
c = c.replace(/#C4F135/g, '#0B0B0C');
c = c.replace(/#a3d625/g, '#1E2024');
c = c.replace(/rgba\(90,122,0,0\.1\)/g, 'rgba(11,11,12,0.06)');
c = c.replace(/rgba\(90,122,0,0\.2\)/g, 'rgba(11,11,12,0.12)');
c = c.replace(/rgba\(90,122,0,0\.3\)/g, 'rgba(11,11,12,0.15)');
c = c.replace(/rgba\(90,122,0,0\.5\)/g, 'rgba(11,11,12,0.2)');
c = c.replace(/rgba\(196,241,53,0\.1\)/g, 'rgba(255,255,255,0.7)');
c = c.replace(/rgba\(196,241,53,0\.3\)/g, 'rgba(11,11,12,0.1)');
c = c.replace(/rgba\(196,241,53,0\.05\)/g, 'rgba(11,11,12,0.04)');

c = c.replace(/force-dark-text/g, 'text-ink-950');
c = c.replace(/force-muted-text/g, 'text-ink-500');
c = c.replace(/dashboard-light-page/g, 'font-editorial text-ink-950');

fs.writeFileSync(path, c, 'utf8');
console.log('ProgressTrackerPage successfully cleaned!');
