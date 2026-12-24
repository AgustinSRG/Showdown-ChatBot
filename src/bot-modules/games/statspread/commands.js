'use strict';
const Path = require('path');
const trigger = require(Path.resolve(__dirname, 'cmd-trigger.js'));
const Lang_File = Path.resolve(__dirname, 'commands.translations');
module.exports = {statspread: function (App) {
 this.setLangFile(Lang_File);
 if (!this.can('games', this.room)) return this.replyAccessDenied('games');
 if (this.getRoomType(this.room) !== 'chat') return this.errorReply(this.mlt('nochat'));
 const args = (this.arg || '').split(',').map(x => x.trim());
 if (!args[0]) return this.errorReply(this.usage({desc:this.mlt('games')},{desc:this.mlt('maxpoints')},{desc:this.mlt('anstime')}));
 const games = parseInt(args[0], 10), points = parseInt(args[1] || '5', 10), seconds = parseInt(args[2] || '15', 10);
 if (!Number.isInteger(games) || games < 1 || !Number.isInteger(points) || points < 1 || !Number.isInteger(seconds) || seconds < 5 || seconds > 300) return this.errorReply(this.mlt('invalid'));
 const StatSpread = App.modules.games.system.templates.statspread;
 if (!App.modules.games.system.createGame(this.room, new StatSpread(this.room, games, points, seconds * 1000), trigger)) return this.errorReply(this.mlt(1));
}};
