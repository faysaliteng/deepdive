'use strict';
/** What macOS calls the permission for mouse and keyboard: up to macOS 26 "Accessibility", since macOS 27 "Device Control and Data Access". Both names are said there, because older help still has the first. */
const controlName = (version) => (parseInt(version, 10) >= 27 ? 'Device Control and Data Access (once called Accessibility)' : 'Accessibility');
module.exports = { controlName };
