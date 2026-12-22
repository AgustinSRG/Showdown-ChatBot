'use strict';

const Path = require('path');
const Lang_File = Path.resolve(__dirname, 'statspread.translations');
const Chat = Tools('chat');
const ROUND_WAIT = 3000;
const ROUND_DURATION = 15000;

exports.setup = function (App) {
	class StatSpread {
		constructor(room, games, scorecap, duration) {
			this.room = room;
			this.lang = App.config.language.rooms[room] || App.config.language['default'];
			this.maxRounds = games || 20;
			this.duration = duration || ROUND_DURATION;
			this.scorecap = Math.max(1, Math.abs(parseInt(scorecap, 10) || 5));
			this.players = Object.create(null);
			this.round = 0;
			this.timer = null;
			this.answered = false;
			this.answers = [];
			this.spread = '';
			this.status = 'ready';
		}
		mlt(key) { return App.multilang.mlt(Lang_File, this.lang, key); }
		send(message) { App.bot.sendTo(this.room, message); }
		start() {
			try { this.pokedex = App.data.getPokedex(); } catch (err) { this.send('Stat Spread could not load Pokémon data.'); return this.terminate(); }
			if (!this.pokedex || !Object.keys(this.pokedex).length) { this.send('Stat Spread could not load Pokémon data.'); return this.terminate(); }
			this.status = 'playing';
			this.send(Chat.bold(this.mlt('start')) + ' ' + Chat.bold('Rounds:') + ' ' + this.maxRounds + ' | ' + Chat.bold('Points to win:') + ' ' + this.scorecap + ' | ' + Chat.bold('Time:') + ' ' + Math.floor(this.duration / 1000) + 's. Use ' + Chat.code((App.config.parser.tokens[0] || '') + 'g [Pokémon]') + ' to answer.');
			this.nextRound();
		}
		nextRound() {
			if (this.status !== 'playing') return;
			clearTimeout(this.timer);
			if (this.round >= this.maxRounds) { this.send(Chat.bold('Stat Spread has ended!')); return this.terminate(); }
			this.round++;
			this.answered = false;
			const ids = Object.keys(this.pokedex).filter(id => this.pokedex[id] && this.pokedex[id].baseStats);
			const chosen = this.pokedex[ids[Math.floor(Math.random() * ids.length)]];
			const stats = Object.values(chosen.baseStats);
			this.spread = stats.join(' / ');
			this.bst = stats.reduce((a, b) => a + b, 0);
			this.answers = ids.filter(id => Object.values(this.pokedex[id].baseStats).join(' / ') === this.spread).map(id => this.pokedex[id].name || this.pokedex[id].species).filter(Boolean);
			this.send(Chat.bold('Round ' + this.round + '/' + this.maxRounds) + ' | ' + Chat.bold(this.spread) + ' [BST: ' + this.bst + ']');
			this.timer = setTimeout(() => {
				if (this.answered || this.status !== 'playing') return;
				this.send('Time is up! Correct answer' + (this.answers.length > 1 ? 's are: ' : ' is: ') + this.answers.join(', '));
				this.timer = setTimeout(() => this.nextRound(), ROUND_WAIT);
			}, this.duration);
		}
		guess(ident, answer) {
			if (this.status !== 'playing' || this.answered || !answer) return;
			const toId = Tools('text').toId;
			if (!this.answers.some(name => toId(name) === toId(answer.trim()))) return;
			this.answered = true;
			clearTimeout(this.timer);
			const id = ident.id;
			if (!this.players[id]) this.players[id] = {name: ident.name, points: 0};
			const player = this.players[id];
			player.name = ident.name;
			player.points++;
			this.send(Chat.bold(ident.name) + ' got it right and has ' + player.points + ' points!' + (this.answers.length > 1 ? ' Possible answers: ' + this.answers.join(', ') : ''));
			if (player.points >= this.scorecap) {
				this.send(Chat.bold('Congratulations to ' + player.name + ' for winning Stat Spread!'));
				this.terminate();
			} else {
				this.timer = setTimeout(() => this.nextRound(), ROUND_WAIT);
			}
		}
		post() { if (this.status === 'playing') this.send(Chat.bold('Round ' + this.round + '/' + this.maxRounds) + ' | ' + Chat.bold(this.spread) + ' [BST: ' + this.bst + ']'); }
		skip() {
			if (this.status !== 'playing') return;
			clearTimeout(this.timer);
			this.send('Correct answer' + (this.answers.length > 1 ? 's are: ' : ' is: ') + this.answers.join(', '));
			this.timer = setTimeout(() => this.nextRound(), ROUND_WAIT);
		}
		terminate() { clearTimeout(this.timer); this.status = 'ended'; App.modules.games.system.terminateGame(this.room); }
		destroy() { clearTimeout(this.timer); }
	}
	return StatSpread;
};
