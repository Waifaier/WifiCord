'use strict';
// Códigos secretos do Pingo Life 2. Só o hash (sha256 com sal) fica aqui: o cliente nunca vê a lista.
// Para criar um código novo: node -e "..." com o mesmo sal, ou peça ao Claude.
const crypto = require('node:crypto');
const SALT = 'pingolife2-secret-v1';
const normalize = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const hashCode = c => crypto.createHash('sha256').update(`${SALT}:${normalize(c)}`).digest('hex');

// hash -> { id, reward }   (id aparece só no servidor e no registro de quem usou)
const CODES = {
  '4e373e8459e519f30391e9491844a8720e220fc29d763b335c2847843254a1c3': { id: 'pin-4e373e', reward: {"unlock":"pingotita"} },
  '589eca56ccb6d49ce6c0dcdee9210627770a4859832ab0643f34a9e1f6deca6a': { id: 'dut-589eca', reward: {"items":["x-secret-lanterna"]} },
  'd4499af58cba118c62bf170c9c5eb9096292934f1c1e3f9f332b22fa5db7f35a': { id: 'bis-d4499a', reward: {"items":["x-secret-coroabiscoito"]} },
  '961cb1f83c107732893feba6e0cbbd70cfb6a823ef6f5299696b5af6b99954db': { id: 'gli-961cb1', reward: {"items":["x-secret-asasglitch"]} },
  'c5f045f7f42ef514ee262551ccf175deffdef632495155236616325424890d70': { id: 'mei-c5f045', reward: {"items":["x-aura-meialua"]} },
  '1541e03173b0c15c587b5505e52757fc6f029c3d59df661ffb06c3e5f343e329': { id: 'vaz-1541e0', reward: {"items":["x-eyes-vazio"]} },
  '7391ccc47b85d5bff0d6e2a216259a8e5b93f2e01674e2fb0dd63efe9b635e8e': { id: 'zip-7391cc', reward: {"items":["x-mouth-ziper"]} },
  '0e36ad791ced9917c4bc8e76f6a63275162ef3b84905388475d88a8a59e163b6': { id: 'chu-0e36ad', reward: {"items":["x-pat-codigo"]} },
  '533b73b913bd55882cf604fbc2ab3b08badc8e479dbeb9ac4a98cd0f2372d2d4': { id: 'arc-533b73', reward: {"items":["x-secret-cachecolarco"]} },
  '6a7536b51dcd531047c0a96c932797fb32cc133581f17d5495a4092982a398fc': { id: 'nao-6a7536', reward: {"items":["x-poster-naoabra"]} },
  '0e408de04792090590d8444377c5e98c74deb6816b2989f0101c9515a49783ef': { id: 'gra-0e408d', reward: {"items":["x-secret-grade"]} },
  'b486d135564dd06b1ad3425c37337364fa60727932d093ec2d1877bc5d39df2a': { id: 'fan-b486d1', reward: {"items":["x-skin-fantasma"]} },
  '42a9c2773eb5047757114281fb0110a2cccd12e75a595d92145eb4f661e104c0': { id: 'com-42a9c2', reward: {"items":["x-tip-cometa"]} },
  '55233fd0dbe1dbc659d502cfb7173d9b18ba12b18642193e08cdb119d7400967': { id: 'cim-55233f', reward: {"items":["x-out-prisma"]} },
  '48ae96afe2f9ffb048971f9f7c4770ddeb2be699f3b5b2b27a901c435018a616': { id: 'anj-48ae96', reward: {"items":["x-secret-halo"]} },
  '34793e002af20b0fd85ff7d272264d1a1ee3d0363debe5658b5a26cc73dfd7af': { id: 'wif-34793e', reward: {"coins":50} },
};

module.exports = { CODES, hashCode, normalize };
