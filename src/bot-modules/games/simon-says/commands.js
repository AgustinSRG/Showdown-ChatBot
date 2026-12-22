'use strict';
const Path = require('path');
const Lang_File = Path.resolve(__dirname, 'commands.translations');
module.exports = {
	simonsays: function (App) {
  this.setLangFile(Lang_File);
		if (!this.can('games', this.room)) return this.replyAccessDenied('games');
		if (this.getRoomType(this.room) !== 'chat') return this.errorReply(this.mlt('nochat'));
		const SimonSays = App.modules.games.system.templates['simon-says'];
		if (!App.modules.games.system.createGame(this.room, new SimonSays(this.room), require('./cmd-trigger.js'))) return this.errorReply(this.mlt(1));
	},
};
