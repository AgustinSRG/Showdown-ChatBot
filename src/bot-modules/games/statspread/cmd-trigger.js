'use strict';
module.exports = {
 end: 'endstatspread',
 endstatspread: function (game) { if (!this.can('games', this.room)) return this.replyAccessDenied('games'); game.system.terminate(); },
	g: 'guess',
	guess: function (game) { game.system.guess(this.byIdent, this.arg); },
	stat: 'show',
	show: function (game) { game.system.post(); },
	skip: function (game) {
		if (!this.can('games', this.room)) return this.replyAccessDenied('games');
		game.system.skip();
	},
};
