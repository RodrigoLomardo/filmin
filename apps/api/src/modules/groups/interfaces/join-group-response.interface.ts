import type { GroupTipo } from '../../../common/enums/group-tipo.enum';

/** Resposta do POST /groups/join/:inviteCode. Não inclui dados dos membros. */
export interface JoinGroupResponse {
  id: string;
  tipo: GroupTipo;
  soloGroupId: string;
}
