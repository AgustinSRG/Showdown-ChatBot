'use strict';
const Path = require('path');
const Lang_File = Path.resolve(__dirname, 'commands.translations');
module.exports = {
	bees: function (App) {
  this.setLangFile(Lang_File);
		if (!this.can('games', this.room)) return this.replyAccessDenied('games');
		if (this.getRoomType(this.room) !== 'chat') return this.errorReply(this.mlt('nochat'));
		const Bees = App.modules.games.system.templates.bees;
		if (!App.modules.games.system.createGame(this.room, new Bees(this.room), require('./cmd-trigger.js'))) return this.errorReply(this.mlt(1));
	},
};
