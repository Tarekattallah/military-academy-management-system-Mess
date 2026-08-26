const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else {
      if (file.endsWith('.jsx')) results.push(file);
    }
  });
  return results;
}

const files = walk('c:/Users/Admin/Desktop/tarek/MessOps/client/src');
let changedFiles = 0;
let missedCount = 0;

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let newContent = content;
  
  // Rule 1: Find className=... followed by { ... .toLocaleString(
  newContent = newContent.replace(/className=\"([^\"]*)\"([^\>]*\>)[^{]*\{[^}]*\.toLocaleString\(/g, function(match, classes, rest) {
    if (!classes.includes('numeric') && !classes.includes('kpi-number')) {
      missedCount++;
      return match.replace(classes, classes.trim() + ' numeric');
    }
    return match;
  });

  // Rule 2: Find bare <span> followed by { ... .toLocaleString(
  newContent = newContent.replace(/<span>([^{]*\{[^}]*\.toLocaleString\()/g, function(match, inner) {
    missedCount++;
    return '<span className="numeric">' + inner;
  });

  if (content !== newContent) {
    fs.writeFileSync(file, newContent, 'utf8');
    changedFiles++;
    console.log('Updated toLocaleString wrapper in:', file);
  }
});
console.log('Total files changed for toLocaleString:', changedFiles);
console.log('Total missed elements fixed:', missedCount);
