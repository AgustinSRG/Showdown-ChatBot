'use strict';

const NodeTest = require('node:test');
const describe = NodeTest.describe;
const it = NodeTest.it;
const assert = require('node:assert/strict');
const Path = require('path');

const ToolsMgr = require(Path.resolve(__dirname, '..', 'src', 'tools.js'));
ToolsMgr.setPath(Path.resolve(__dirname, '..', 'src', 'tools'));
ToolsMgr.makeGlobal();

const DecisionMaker = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'decision.js'));
const BattleSetup = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle.js'));

function createMockApp(sentMessages) {
	return {
		config: { debug: false, modules: { battle: {} } },
		bot: {
			getBotNick: () => ' TestBot',
			sendTo: (id, msg) => sentMessages.push({ id: id, msg: msg }),
		},
		data: {
			getPokedex: () => ({}),
			getMoves: () => ({}),
			getAbilities: () => ({}),
			getItems: () => ({}),
		},
		log: () => {},
		reportCrash: () => {},
	};
}

function makeTeamPokemon(count) {
	const arr = [];
	for (let i = 0; i < count; i++) {
		arr.push({ ident: 'p1: Mon' + (i + 1), details: 'Pikachu, L50', condition: '100/100', active: false, stats: {}, moves: ['tackle'] });
	}
	return arr;
}

describe('Team Preview maxChosenTeamSize support', () => {
	it('generates combinations matching req.maxChosenTeamSize for Bring-6-Pick-4 and Bring-6-Pick-3', () => {
		const vgcBattle = {
			gametype: 'doubles',
			teamPreview: 4,
			request: {
				teamPreview: true,
				maxChosenTeamSize: 4,
				side: { pokemon: makeTeamPokemon(6) },
			},
		};
		const vgcDecisions = DecisionMaker.getDecisions(vgcBattle);
		assert.equal(vgcDecisions.length, 360);
		assert.equal(vgcDecisions[0][0].team.length, 4);

		const bssBattle = {
			gametype: 'singles',
			teamPreview: 3,
			request: {
				teamPreview: true,
				maxChosenTeamSize: 3,
				side: { pokemon: makeTeamPokemon(6) },
			},
		};
		const bssDecisions = DecisionMaker.getDecisions(bssBattle);
		assert.equal(bssDecisions.length, 120);
		assert.equal(bssDecisions[0][0].team.length, 3);
	});

	it('falls back to battle.teamPreview when req.maxChosenTeamSize is omitted', () => {
		const battle = {
			gametype: 'singles',
			teamPreview: 3,
			request: {
				teamPreview: true,
				side: { pokemon: makeTeamPokemon(6) },
			},
		};
		const decisions = DecisionMaker.getDecisions(battle);
		assert.equal(decisions[0][0].team.length, 3);
	});

	it('sends exact picked team size in Battle.sendDecision when maxChosenTeamSize is set', () => {
		const sent = [];
		const app = createMockApp(sent);
		const Battle = BattleSetup.setup(app, []);
		const battle = new Battle('battle-gen9vgc-1');
		battle.gametype = 'doubles';
		battle.rqid = 1;
		battle.request = {
			rqid: 1,
			teamPreview: true,
			maxChosenTeamSize: 4,
			side: { pokemon: makeTeamPokemon(6) },
		};

		battle.sendDecision([new DecisionMaker.TeamDecision([2, 5, 0, 4])]);
		assert.equal(sent[0].msg[0], '/choose team 3,6,1,5|1');
	});
});
