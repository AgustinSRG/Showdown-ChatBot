'use strict';

const NodeTest = require('node:test');
const describe = NodeTest.describe;
const it = NodeTest.it;
const assert = require('node:assert/strict');
const Path = require('path');

const ToolsMgr = require(Path.resolve(__dirname, '..', 'src', 'tools.js'));
ToolsMgr.setPath(Path.resolve(__dirname, '..', 'src', 'tools'));
ToolsMgr.makeGlobal();

const Calc = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'calc.js'));

function createMockApp() {
	return {
		config: { debug: false, modules: { battle: {} } },
		bot: { getBotNick: () => ' TestBot', sendTo: () => {} },
		data: {
			getPokedex: () => ({ pikachu: { num: 25, name: 'Pikachu', types: ['Electric'], baseStats: { hp: 35, atk: 55, def: 40, spa: 50, spd: 50, spe: 90 }, abilities: { 0: 'Static' } } }),
			getMoves: () => ({ bellydrum: { num: 187, name: 'Belly Drum', category: 'Status', type: 'Normal' } }),
			getAbilities: () => ({}),
			getItems: () => ({}),
		},
		log: () => {},
		reportCrash: () => {},
	};
}

function createMockBattle(app, BattleData) {
	const battle = {
		id: 'battle-gen9ou-1',
		gen: 9,
		tier: 'ou',
		turn: 1,
		gametype: 'singles',
		players: {
			p1: new BattleData.Player('p1'),
			p2: new BattleData.Player('p2'),
		},
		conditions: Object.create(null),
		rules: [],
		variations: [],
		parsePokemonIdent: ident => ({ side: ident.substr(0, 2), slot: 0, name: ident.split(': ')[1] || '' }),
		getActive: function (ident) {
			const side = ident.substr(0, 2);
			return this.players[side].active[0];
		},
		message: () => {},
		checkTimer: () => {},
		start: () => {},
	};
	const poke1 = new BattleData.Pokemon(BattleData.getPokemon('Pikachu', 9), { name: 'Pikachu' });
	const poke2 = new BattleData.Pokemon(BattleData.getPokemon('Pikachu', 9), { name: 'Pikachu' });
	battle.players.p1.active = [poke1];
	battle.players.p2.active = [poke2];
	return battle;
}

describe('Tier 1 Battle AI bug fixes', () => {
	it('Damage.getChance computes probability of dealing at least p% damage', () => {
		const dmg = new Calc.Damage(100, [85, 90, 95, 100], false, false);
		assert.equal(dmg.getChance(90), 75);
		assert.equal(dmg.getChance(101), 0);

		const emptyDmg = new Calc.Damage(100, [], false, false);
		assert.equal(emptyDmg.getChance(50), 0);
	});

	it('-setboost sets positive boost values instead of negating them', () => {
		const app = createMockApp();
		const BattleData = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle-data.js')).setup(app);
		const minors = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle-minors.js')).setup(app, BattleData);
		const battle = createMockBattle(app, BattleData);

		minors['-setboost'].call(battle, ['-setboost', 'p1a: Pikachu', 'atk', '6'], { from: 'move: Belly Drum' });
		assert.equal(battle.players.p1.active[0].boosts.atk, 6);
	});

	it('clearpoke clears active slots for both p1 and p2', () => {
		const app = createMockApp();
		const BattleData = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle-data.js')).setup(app);
		const majors = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle-majors.js')).setup(app, BattleData);
		const battle = createMockBattle(app, BattleData);
		battle.players.p2.active = [battle.players.p2.active[0], new BattleData.Pokemon(BattleData.getPokemon('Pikachu', 9), { name: 'Pikachu2' })];

		majors.clearpoke.call(battle, ['clearpoke'], {});
		assert.equal(battle.players.p1.active[0], null);
		assert.equal(battle.players.p2.active[0], null);
		assert.equal(battle.players.p2.active[1], null);
	});

	it('faint preserves poke.tera for Revival Blessing in Gen 9', () => {
		const app = createMockApp();
		const BattleData = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle-data.js')).setup(app);
		const majors = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle-majors.js')).setup(app, BattleData);
		const battle = createMockBattle(app, BattleData);
		battle.players.p1.active[0].tera = 'Water';

		majors.faint.call(battle, ['faint', 'p1a: Pikachu'], {}, false);
		assert.equal(battle.players.p1.active[0].fainted, true);
		assert.equal(battle.players.p1.active[0].tera, 'Water');
	});
});
