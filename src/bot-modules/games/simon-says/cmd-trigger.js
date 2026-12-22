'use strict';
module.exports = {
	join: function (game) { game.system.join(this.byIdent); },
	in: 'join',
	leave: function (game) { game.system.leave(this.byIdent); },
	out: 'leave',
	start: function (game) {
		if (!this.can('games', this.room)) return this.replyAccessDenied('games');
		if (!game.system.begin()) this.errorReply('At least two players must join before the game can start.');
	},
	g: 'guess',
	guess: function (game) { game.system.guess(this.byIdent, this.arg); },
	players: function (game) { this.restrictReply('Players: ' + Object.values(game.system.players).map(p => p.name).join(', '), 'games'); },
	end: function (game) { if (!this.can('games', this.room)) return this.replyAccessDenied('games'); game.system.terminate(); },
};
