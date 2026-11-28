const fs = require('fs');
const glob = require('glob');

const files = glob.sync('src/**/*.jsx');
files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  const original = content;
  content = content.replace(/userProfile\?\.schoolId \|\| 'default_school'/g, 'userProfile?.schoolId');
  content = content.replace(/let assignedSchoolId = 'default_school';/g, 'let assignedSchoolId = null;');
  content = content.replace(/userProfile\.schoolId !== 'default_school'/g, 'userProfile.schoolId !== null');
  content = content.replace(/placeholder="e.g. default_school"/g, 'placeholder="e.g. s-001"');
  
  if (content !== original) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated ' + file);
  }
});
