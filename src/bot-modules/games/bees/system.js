'use strict';
const Path = require('path');
const Lang_File = Path.resolve(__dirname, 'bees.translations');
const Chat = Tools('chat');
const ROUND_DURATION = 5000;
const WAIT_DURATION = 3000;
const BASE_HIDE_CHANCE = 0.05;
exports.setup = function (App) {
	class Bees {
		constructor(room) { this.room = room; this.lang = App.config.language.rooms[room] || App.config.language['default']; this.players = Object.create(null); this.status = 'signups'; this.round = 0; this.timer = null; this.ranCount = 0; this.beesReleased = false; }
		mlt(key) { return App.multilang.mlt(Lang_File, this.lang, key); }
		send(msg) { App.bot.sendTo(this.room, msg); }
		start() { this.send(Chat.bold(this.mlt('start')) + ' Use ' + Chat.code((App.config.parser.tokens[0] || '') + 'join') + ' to join, then ' + Chat.code((App.config.parser.tokens[0] || '') + 'start') + '. At least two players are required.'); }
		join(ident) { if (this.status !== 'signups') return; if (!this.players[ident.id]) this.players[ident.id] = {name:ident.name}; }
		leave(ident) { if (this.status === 'signups') delete this.players[ident.id]; }
		begin() {
			if (this.status !== 'signups' || Object.keys(this.players).length < 2) return false;
			this.status = 'playing';
			this.startCount = Object.keys(this.players).length;
			this.send('Use ' + Chat.code((App.config.parser.tokens[0] || '') + 'run') + ' when the swarm appears. You may also stay still and hope the bees do not notice you.');
			this.beforeTurn();
			return true;
		}
		beforeTurn() {
			if (this.status !== 'playing') return;
			this.beesReleased = false;
			this.round++;
			const names = Object.values(this.players).map(p => p.name);
			this.send(Chat.bold('Round ' + this.round) + ' | ' + Chat.bold('Players (' + names.length + '):') + ' ' + names.join(', '));
			this.timer = setTimeout(() => this.initTurn(), WAIT_DURATION);
		}
		initTurn() {
			if (this.status !== 'playing') return;
			this.beesReleased = true;
			this.ranCount = 0;
			this.bigSwarm = Math.random() > 0.75;
			const descriptions = ['killer', 'angry', 'fuzzy, yellow', 'bumble', 'dangerous', 'poisonous'];
			this.send(Chat.bold('A ' + (this.bigSwarm ? 'big ' : '') + 'swarm of ' + descriptions[Math.floor(Math.random() * descriptions.length)] + ' bees has appeared! Run now!'));
			this.timer = setTimeout(() => this.afterTurn(), ROUND_DURATION);
		}
		run(ident) {
			const player = this.players[ident.id];
			if (!player || this.status !== 'playing' || Object.prototype.hasOwnProperty.call(player, 'ran')) return;
			player.ran = this.beesReleased ? ++this.ranCount : 0;
		}
		afterTurn() {
			if (this.status !== 'playing') return;
			this.beesReleased = false;
			let stungCount = Math.ceil(Object.keys(this.players).length / 5) + (this.bigSwarm ? (Object.keys(this.players).length > 10 ? 2 : 1) : 0);
			const playerCount = Object.keys(this.players).length;
			const hideChance = Math.max(BASE_HIDE_CHANCE, playerCount ? (1 / playerCount) * 0.8 : 0);
			const hiddenStung = [], hiddenSafe = [], runners = [];
			for (const [id, player] of Object.entries(this.players)) {
				const ran = Object.prototype.hasOwnProperty.call(player, 'ran') ? player.ran : 0;
				delete player.ran;
				if (!ran) {
					if (Math.random() <= hideChance) hiddenSafe.push(player);
					else hiddenStung.push({id, player});
				} else runners.push({id, player, ran});
			}
			if (hiddenSafe.length) this.send('The bees did not notice ' + hiddenSafe.map(p => p.name).join(', ') + '!');
			stungCount -= hiddenStung.length;
			if (hiddenStung.length) {
				this.send(hiddenStung.map(x => x.player.name).join(', ') + ' tried to hide, but got stung!');
				hiddenStung.forEach(x => delete this.players[x.id]);
			}
			runners.sort((a, b) => a.ran - b.ran);
			if (stungCount > 0) {
				const stung = runners.slice(-stungCount);
				if (stung.length) {
					this.send(stung.map(x => x.player.name).join(', ') + ' ran too slowly and got stung!');
					stung.forEach(x => delete this.players[x.id]);
				}
			}
			const remaining = Object.values(this.players);
			if (!remaining.length) { this.send('Everyone has been stung! The bees win!'); return this.terminate(); }
			if (remaining.length === 1) { this.send('Congratulations to ' + Chat.bold(remaining[0].name) + ' for outsmarting the bees and winning!'); return this.terminate(); }
			this.beforeTurn();
		}
		terminate() { clearTimeout(this.timer); this.status = 'ended'; App.modules.games.system.terminateGame(this.room); }
		destroy() { clearTimeout(this.timer); }
	}
	return Bees;
};
