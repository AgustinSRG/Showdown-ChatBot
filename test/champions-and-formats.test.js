'use strict';

const NodeTest = require('node:test');
const describe = NodeTest.describe;
const it = NodeTest.it;
const assert = require('node:assert/strict');
const Path = require('path');

const ToolsMgr = require(Path.resolve(__dirname, '..', 'src', 'tools.js'));
ToolsMgr.setPath(Path.resolve(__dirname, '..', 'src', 'tools'));
ToolsMgr.makeGlobal();

const ShowdownBot = require(Path.resolve(__dirname, '..', 'src', 'showdown', 'showdown-bot.js'));
const Calc = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'calc.js'));

function createMockApp() {
	return {
		config: { debug: false, modules: { battle: {} } },
		bot: { getBotNick: () => ' TestBot', sendTo: () => {} },
		data: {
			getPokedex: () => ({
				garchomp: {
					num: 445,
					name: 'Garchomp',
					types: ['Dragon', 'Ground'],
					baseStats: { hp: 108, atk: 130, def: 95, spa: 80, spd: 85, spe: 102 },
					abilities: { 0: 'Sand Veil', H: 'Rough Skin' },
				},
				spectrier: {
					num: 897,
					name: 'Spectrier',
					types: ['Ghost'],
					baseStats: { hp: 100, atk: 65, def: 60, spa: 145, spd: 80, spe: 130 },
					abilities: { 0: 'Grim Neigh' },
				},
			}),
			getMoves: () => ({
				astralbarrage: { num: 825, name: 'Astral Barrage', basePower: 120, accuracy: 100, pp: 5, category: 'Special', type: 'Ghost', target: 'allAdjacentFoes' },
				snaptrap: { num: 779, name: 'Snap Trap', basePower: 35, accuracy: 100, pp: 15, category: 'Physical', type: 'Grass', target: 'normal' },
				tackle: { num: 33, name: 'Tackle', basePower: 40, accuracy: 100, pp: 35, category: 'Physical', type: 'Normal', target: 'normal' },
			}),
			getAbilities: () => ({}),
			getItems: () => ({}),
		},
		log: () => {},
		reportCrash: () => {},
	};
}

describe('Showdown formats bitmask and Champions mod support', () => {
	it('decodes extended |formats| hex flags (level50, bestOfDefault, teraPreviewDefault, itemClauseDefault)', () => {
		const bot = new ShowdownBot.Bot('sim3.psim.us', 443, 'showdown');
		// 2 + 4 + 8 + 16 + 64 + 128 + 256 = 478 (0x1de)
		bot.updateFormats('|,1|Gen 9|[Gen 9 Champions] VGC 2026 Reg M-D,1de|[Gen 9] OU,e');
		const vgc = bot.formats['gen9championsvgc2026regmd'];
		const ou = bot.formats['gen9ou'];

		assert.equal(vgc.team, true);
		assert.equal(vgc.ladder, true);
		assert.equal(vgc.chall, true);
		assert.equal(Boolean(vgc.disableTournaments), false);
		assert.equal(vgc.level50, true);
		assert.equal(vgc.bestOfDefault, true);
		assert.equal(vgc.teraPreviewDefault, true);
		assert.equal(vgc.itemClauseDefault, true);

		assert.equal(Boolean(ou.level50), false);
		assert.equal(Boolean(ou.bestOfDefault), false);
		assert.equal(Boolean(ou.teraPreviewDefault), false);
		assert.equal(Boolean(ou.itemClauseDefault), false);
	});

	it('applies Champions move overrides and PP calculation without changing Gen 9 base data', () => {
		const app = createMockApp();
		const BattleData = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle-data.js')).setup(app);

		const gen9Astral = BattleData.getMove('astralbarrage', 9);
		const champAstral = BattleData.getMove('astralbarrage', 'champions');
		const champSnap = BattleData.getMove('snaptrap', 'champions');
		const champTackle = BattleData.getMove('tackle', 'champions');

		assert.equal(gen9Astral.basePower, 120);
		assert.equal(champAstral.basePower, 110);
		assert.equal(champSnap.type, 'Steel');

		const moveObj = new BattleData.Move(champTackle, true);
		assert.equal(moveObj.pp, 20);
	});

	it('sets champions and levelclausemod battle conditions from |tier| and |rule|', () => {
		const app = createMockApp();
		const BattleData = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle-data.js')).setup(app);
		const Battle = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle.js')).setup(app, []);
		const majors = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle-majors.js')).setup(app, BattleData);
		const battle = new Battle('battle-gen9championsou-1');

		majors.tier.call(battle, ['tier', '[Gen 9 Champions] OU'], {}, true);
		majors.rule.call(battle, ['rule', 'Level Clause Mod: Pokémon levels are not fixed at 50'], {}, true);

		assert.equal(battle.conditions.champions, true);
		assert.equal(battle.conditions.levelclausemod, true);
	});

	it('computes Champions Stat Points stats and damage in calc.js', () => {
		const app = createMockApp();
		const BattleData = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle-data.js')).setup(app);
		const garchomp = new Calc.Pokemon(BattleData.getPokemon('garchomp', 'champions'), {
			level: 50,
			evs: { hp: 252, atk: 252 },
			nature: { name: 'Adamant', plus: 'atk', minus: 'spa' },
		});

		const stats = garchomp.getStats(9, { champions: true });
		// Standard Champions Lv50: HP = 108 + 32 + 75 = 215; Atk = floor((130 + 32 + 20) * 1.1) = 200
		assert.equal(stats.hp, 215);
		assert.equal(stats.atk, 200);
		assert.equal(stats.def, 115);

		const spectrier = new Calc.Pokemon(BattleData.getPokemon('spectrier', 'champions'), {
			level: 50,
			stats: { hp: 175, atk: 70, def: 80, spa: 197, spd: 100, spe: 182 },
		});
		const defChomp = new Calc.Pokemon(BattleData.getPokemon('garchomp', 'champions'), {
			level: 50,
			stats: { hp: 215, atk: 200, def: 115, spa: 90, spd: 105, spe: 122 },
		});
		const move = BattleData.getMove('astralbarrage', 9);
		const cond = new Calc.Conditions({});
		const champDmg = Calc.calculate(spectrier, defChomp, move, cond, cond, { champions: true }, 9);
		const gen9Dmg = Calc.calculate(spectrier, defChomp, move, cond, cond, {}, 9);

		// Champions Astral Barrage (110 BP) deals strictly less than Gen 9 (120 BP) against equal HP/SpD
		assert.ok(champDmg.getMax() < gen9Dmg.getMax());
	});
});
