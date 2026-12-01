import { IMPLEMENTED_PLUGINS } from '../registry.js';
import { testGamePluginContract } from '../testing/contract.js';

for (const plugin of IMPLEMENTED_PLUGINS) {
  testGamePluginContract(plugin, Math.max(2, plugin.minPlayers));
}
