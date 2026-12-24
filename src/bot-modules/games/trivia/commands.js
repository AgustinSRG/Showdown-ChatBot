/**
 * Commands File
 *
 * trivia: creates a game of Trivia
 */

'use strict';

const Path = require('path');
const Text = Tools('text');

const Lang_File = Path.resolve(__dirname, 'commands.translations');
const trigger = require(Path.resolve(__dirname, 'cmd-trigger.js'));

module.exports = {
	trivia: function (App) {
		this.setLangFile(Lang_File);
		const Trivia = App.modules.games.system.templates.trivia.trivia;
		if (!this.can('games', this.room)) return this.replyAccessDenied('games');
		if (!this.arg) {
			return this.errorReply(this.usage({desc: this.mlt('games')},
				{desc: this.mlt('maxpoints'), optional: true}, {desc: this.mlt('anstime'), optional: true}, {desc: this.mlt('categories'), optional: true}));
		}
		let args = this.args;
		if (this.getRoomType(this.room) !== 'chat') return this.errorReply(this.mlt('nochat'));
		let games = parseInt(args[0]);
		if (Text.toId(args[0]) === 'inf' || Text.toId(args[0]) === 'infinite') {
			games = 0;
		}
		let points = parseInt(args[1] || "0");
		if (Text.toId(args[1]) === 'inf' || Text.toId(args[1]) === 'infinite') {
			points = 0;
		}
		let ansTime = parseInt(args[2] || "30");
		let categories = (args[3] || '').split('|').map(x => x.trim()).filter(Boolean);
		if (isNaN(ansTime) || ansTime < 10 || ansTime > 300) {
			return this.errorReply(this.mlt(0));
		}
		if (games < 0 || points < 0 || isNaN(games) || isNaN(points)) {
			return this.errorReply(this.usage({desc: this.mlt('games')},
				{desc: this.mlt('maxpoints'), optional: true}, {desc: this.mlt('anstime'), optional: true}, {desc: this.mlt('categories'), optional: true}));
		}
		const triviaData = App.modules.games.system.templates.trivia.data;
		const matching = Object.values(triviaData).filter(q => !categories.length || categories.some(c => Text.toId(c) === Text.toId(q.category || 'General')));
		if (!matching.length) {
			return this.errorReply(this.mlt(2));
		}
		let trivia = new Trivia(this.room, games, points, ansTime * 1000, categories);
		if (!App.modules.games.system.createGame(this.room, trivia, trigger)) {
			return this.errorReply(this.mlt(1));
		}
	},
};
