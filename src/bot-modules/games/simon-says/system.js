'use strict';
const Path = require('path');
const Lang_File = Path.resolve(__dirname, 'simon-says.translations');
const Chat = Tools('chat');
const ACTIONS = ['up', 'down', 'left', 'right', 'front', 'back'];
const INVERSE = {up:'down', down:'up', left:'right', right:'left', front:'back', back:'front'};
exports.setup = function (App) {
	class SimonSays {
		constructor(room) { this.room = room; this.lang = App.config.language.rooms[room] || App.config.language['default']; this.players = Object.create(null); this.status = 'signups'; this.round = 0; this.timer = null; this.answerKey = []; this.shouldAnswer = true; }
		mlt(key) { return App.multilang.mlt(Lang_File, this.lang, key); }
		send(msg) { App.bot.sendTo(this.room, msg); }
		start() { this.send(Chat.bold(this.mlt('start')) + ' Use ' + Chat.code((App.config.parser.tokens[0] || '') + 'join') + ' to join. At least two players are needed; then use ' + Chat.code((App.config.parser.tokens[0] || '') + 'start') + '.'); }
		join(ident) { if (this.status !== 'signups') return; if (!this.players[ident.id]) this.players[ident.id] = {name:ident.name, answer:null}; }
		leave(ident) { if (this.status === 'signups') delete this.players[ident.id]; }
		begin() {
			if (this.status !== 'signups' || Object.keys(this.players).length < 2) return false;
			this.status = 'playing';
			this.send('Submit moves with ' + Chat.code((App.config.parser.tokens[0] || '') + 'g [move, move, ...]') + '. Modifiers: Inversion reverses directions, Retrograde reverses order, and Double repeats the sequence.');
			this.postPlayers();
			this.timer = setTimeout(() => this.nextRound(), 5000);
			return true;
		}
		postPlayers() { const names = Object.values(this.players).map(p => p.name); this.send('Players (' + names.length + '): ' + names.join(', ')); }
		nextRound() {
			if (this.status !== 'playing') return;
			this.round++;
			const length = 4 + Math.floor(Math.random() * 4);
			const base = Array.from({length}, () => ACTIONS[Math.floor(Math.random() * ACTIONS.length)]);
			const inversion = Math.random() > 0.75, retrograde = Math.random() > 0.75, double = Math.random() > 0.8;
			this.shouldAnswer = Math.random() <= 0.7;
			this.answerKey = base.slice();
			if (inversion) this.answerKey = this.answerKey.map(move => INVERSE[move]);
			if (retrograde) this.answerKey.reverse();
			if (double) this.answerKey = this.answerKey.concat(this.answerKey);
			const mods = [inversion && 'Inversion', retrograde && 'Retrograde', double && 'Double'].filter(Boolean);
			const names = ['Simeon says: ', 'Susan says: ', 'Samson says: ', 'Simone says: ', 'Simba says: ', '', '', ''];
			const prefix = this.shouldAnswer ? 'Simon Says: ' : names[Math.floor(Math.random() * names.length)];
			this.send(Chat.bold('Round ' + this.round) + (mods.length ? ' | ' + Chat.bold('[' + mods.join('|') + ']') : '') + ' | ' + Chat.bold(prefix) + Chat.code(base.join(', ')));
			for (const player of Object.values(this.players)) player.answer = null;
			const time = Math.max(this.answerKey.length * 1000, 2.5 * this.answerKey.length * ((100 - this.round * 2) / 100) * 1000);
			this.timer = setTimeout(() => this.endRound(), time);
		}
		guess(ident, answer) {
			const player = this.players[ident.id];
			if (this.status !== 'playing' || !player || player.answer !== null || !answer) return;
			player.answer = answer.split(',').map(x => x.trim().toLowerCase());
		}
		endRound() {
			if (this.status !== 'playing') return;
			const eliminated = [];
			for (const [id, player] of Object.entries(this.players)) {
				let valid = this.shouldAnswer ? !!player.answer && this.answerKey.every((move, i) => player.answer[i] === move) : !player.answer;
				if (!valid) { eliminated.push(player.name); delete this.players[id]; }
			}
			if (eliminated.length) this.send(eliminated.join(', ') + (eliminated.length === 1 ? ' was' : ' were') + ' eliminated!');
			const remaining = Object.values(this.players);
			if (remaining.length === 1) { this.send('Congratulations! ' + Chat.bold(remaining[0].name) + ' has won Simon Says!'); return this.terminate(); }
			if (!remaining.length) { this.send('Everyone has been eliminated! Better luck next time.'); return this.terminate(); }
			this.postPlayers();
			this.timer = setTimeout(() => this.nextRound(), 3000);
		}
		terminate() { clearTimeout(this.timer); this.status = 'ended'; App.modules.games.system.terminateGame(this.room); }
		destroy() { clearTimeout(this.timer); }
	}
	return SimonSays;
};
