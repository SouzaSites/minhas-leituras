// Como o aparelho e a conta se acertam. Sem tela e sem rede própria, para poder ser testado.
//   dados.atualizado = última mudança feita aqui
//   dados.enviado    = versão que sabemos estar igual na conta
const Sincronia = (() => {
  const LISTAS = ['livros', 'sessoes', 'colecoes', 'diario', 'marcas', 'vocabulario'];
  const vazio = d => !LISTAS.some(k => d[k]?.length) && !d.cronometro;

  /* Junta duas cópias sem perder registro de nenhuma. Nos repetidos e nos ajustes, vale a `principal`. */
  function juntar(principal, outra) {
    const r = { ...outra, ...principal };
    for (const k of LISTAS) {
      const meus = principal[k] || [], ids = new Set(meus.map(x => x.id));
      const deLa = new Map((outra[k] || []).map(x => [x.id, x]));
      const maisNovo = x => (deLa.get(x.id)?.modificado || 0) > (x.modificado || 0) ? deLa.get(x.id) : x;
      // no vocabulário as ocorrências das duas cópias se somam
      const mescla = k === 'vocabulario' ? x => deLa.has(x.id) ? Vocab.juntarRegistro(x, deLa.get(x.id)) : x : maisNovo;
      r[k] = [...meus.map(mescla), ...(outra[k] || []).filter(x => !ids.has(x.id))];
    }
    // no mesmo livro digital, ler atrasado num aparelho não apaga o avanço do outro
    r.livros = r.livros.map(l => {
      const d = l.digital, o = d && (outra.livros || []).find(x => x.id === l.id)?.digital;
      if (!o || o.hash !== d.hash) return l;
      const pos = (o.pos?.em || 0) > (d.pos?.em || 0) ? o.pos : d.pos;
      const max = (o.max?.pct || 0) > (d.max?.pct || 0) ? o.max : d.max;
      return { ...l, digital: { ...d, pos, max } };
    });
    if (principal.conquistas || outra.conquistas) r.conquistas = { ...outra.conquistas, ...principal.conquistas };
    r.protecoes = [...new Set([...(principal.protecoes || []), ...(outra.protecoes || [])])];
    r.fila = [...new Set([...(principal.fila || []), ...(outra.fila || [])])];
    const c = principal.cronometro || outra.cronometro;
    // um cronômetro que já virou sessão do outro lado não volta a correr
    r.cronometro = c && !r.sessoes.some(s => s.id === c.sid) ? c : null;
    return r;
  }

  /* 'enviar' | 'baixar' | 'juntar' | 'zerar' | 'nada' */
  function decidir(local, uid, remoto) {
    if (local.dono && local.dono !== uid) return remoto ? 'baixar' : 'zerar';
    if (!remoto) return 'enviar';
    if (!local.dono) return vazio(local) ? 'baixar' : 'juntar'; // primeiro login neste aparelho
    const aqui = local.atualizado || 0, la = remoto.atualizado || 0;
    if (local.enviado === undefined) return aqui > la ? 'enviar' : aqui < la ? 'baixar' : 'nada';
    const mudouAqui = aqui !== local.enviado, mudouLa = la !== local.enviado;
    return mudouAqui && mudouLa ? 'juntar' : mudouAqui ? 'enviar' : mudouLa ? 'baixar' : 'nada';
  }

  const pendente = d => (d.atualizado || 0) !== d.enviado;

  /* Uma rodada completa. `ler` devolve a cópia da conta (ou null); `gravar` manda; os dois podem falhar.
     Só depois de ler a conta é que se grava nela: uma falha nunca sobrescreve nada. */
  async function executar({ dados, uid, ler, gravar, trocar, guardar, agora = Date.now }) {
    const remoto = await ler();
    const acao = decidir(dados(), uid, remoto);
    const { chaveGoogle } = dados();
    let baixou = false;

    if (acao === 'baixar') {
      const versao = remoto.atualizado || 0;
      trocar({ ...remoto, chaveGoogle, dono: uid, atualizado: versao, enviado: versao });
      return { acao, mudouAqui: true };
    }
    if (acao === 'nada') {
      dados().enviado = dados().atualizado || 0;
      guardar();
      return { acao, mudouAqui: false };
    }
    if (acao === 'zerar') { trocar({ chaveGoogle, dono: uid }); baixou = true; }
    if (acao === 'juntar') {
      const d = dados(), meuPrimeiro = d.dono === uid && (d.atualizado || 0) > (remoto.atualizado || 0);
      const junto = meuPrimeiro ? juntar(d, remoto) : juntar(remoto, d);
      trocar({ ...junto, chaveGoogle, dono: uid, atualizado: agora(), enviado: d.enviado });
      baixou = true;
    }

    const d = dados();
    d.dono = uid;
    d.atualizado ||= agora();
    const { chaveGoogle: _, enviado: __, ...copia } = d; // a chave do Google fica só no aparelho
    const versao = copia.atualizado;
    await gravar(JSON.parse(JSON.stringify(copia)));
    dados().enviado = versao;
    guardar();
    return { acao, mudouAqui: baixou };
  }

  return { juntar, decidir, pendente, executar };
})();

if (typeof module !== 'undefined') module.exports = Sincronia;
