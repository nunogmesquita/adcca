package pt.adcca.error

object Messages {
    // Generic
    const val NAME_REQUIRED = "Nome é obrigatório"
    const val GENDER_REQUIRED = "Género é obrigatório"
    const val BIRTH_DATE_REQUIRED = "Data de nascimento é obrigatória"
    const val NIF_INVALID = "NIF inválido"
    const val CC_INVALID = "N.º CC inválido"
    const val RESIDENCE_PERMIT_INVALID = "N.º do título de residência inválido: use 6 a 12 letras ou algarismos."
    const val PASSPORT_INVALID = "N.º do passaporte inválido: use 6 a 9 letras ou algarismos."
    const val IBAN_INVALID = "IBAN inválido (use um IBAN português, PT50...)"
    const val PRICE_POSITIVE = "Preço deve ser positivo"
    const val PRICE_NOT_NEGATIVE = "Os preços não podem ser negativos"
    const val PRICE_REQUIRED = "Preço é obrigatório"
    const val START_DATE_REQUIRED = "Data de início é obrigatória"
    const val SEASON_REQUIRED = "Época é obrigatória"
    const val LEVEL_REQUIRED = "Escalão é obrigatório"
    const val SPORT_REQUIRED = "Modalidade é obrigatória"
    const val EDITION_ID_REQUIRED = "ID da edição é obrigatório"
    const val PARENT_ID_REQUIRED = "ID do encarregado de educação é obrigatório"
    const val CAPACITY_MIN = "Capacidade mínima é 1"
    const val END_DATE_REQUIRED = "Data de fim é obrigatória"
    const val CAPACITY_REQUIRED = "Capacidade máxima é obrigatória"
    const val PHONE_INVALID = "Contacto inválido"
    const val CONTACT_PHONE_REQUIRED = "Contacto telefónico é obrigatório"
    const val CONTACT_EMAIL_INVALID = "Email inválido"
    const val REASON_REQUIRED = "Motivo é obrigatório"
    const val DELETED_ACTIVITY = "Atividade eliminada com sucesso"
    const val DELETE_ACTIVITY_HAS_HISTORY =
        "Esta atividade tem histórico (inscrições, equipas, treinos ou faturas). Abra-a para ver o que seria eliminado."
    const val DELETE_CONFIRMATION_MISMATCH = "Para confirmar, escreva exatamente \"%s\"."
    const val DELETED_ENROLLMENT = "Inscrição eliminada com sucesso"
    const val MISSING_ID_ERROR = "Deve especificar parentId, athleteId ou enrollmentI"
    const val ENROLLMENTS_CLOSED = "Inscrições encerradas"
    const val FULL_CAPACITY = "Capacidade máxima atingida"
    const val NOT_CONFIRMED_DOCUMENT = "Documento ainda não confirmado"
    const val MAX_SIZE_DOCUMENT = "Ficheiro excede o tamanho máximo de '%s' MB"
    const val ACTIVE_ENROLLMENTS_NOT_FOUND = "Atleta não tem inscrições ativas na ADCCA"
    const val VALUE_POSITIVE = "Valor deve ser positivo"
    const val VALUE_NOT_NEGATIVE = "O valor não pode ser negativo"
    const val DELETING_SEASON_ERROR = "Não é possível eliminar a época ativa"

    // Auth
    const val AUTH_UNAUTHENTICATED = "Autenticação necessária"
    const val AUTH_FORBIDDEN = "Sem permissões para aceder a este recurso"

    // OTP / parent verification
    const val OTP_INVALID_OR_EXPIRED = "Código inválido ou expirado"
    const val OTP_TOO_MANY_ATTEMPTS = "Demasiadas tentativas. Peça um novo código."
    const val OTP_EMAIL_LOCKED = "Demasiadas tentativas. Por segurança, este email está bloqueado até às %s. " +
        "Tente novamente depois ou contacte info@adcca.pt."
    const val OTP_TOO_MANY_REQUESTS = "Aguarde antes de pedir um novo código."
    const val PARENT_VERIFICATION_REQUIRED = "Verificação de email necessária"
    const val PARENT_EMAIL_NOT_VERIFIED = "O email indicado tem de ser o email que verificou com o código."
    const val PARENT_NOT_OWNER = "Não tem permissões para alterar as inscrições deste atleta"
    const val OTP_CODE_REQUIRED = "Código é obrigatório"
    const val ENROLLMENT_ID_REQUIRED = "ID da inscrição é obrigatório"

    // Parent portal
    const val PARENT_PORTAL_SESSION_EXPIRED = "A sessão terminou. Peça um novo código para entrar."
    const val PARENT_PORTAL_NOT_A_PARENT = "Não encontramos inscrições feitas com este email."
    const val PARENT_PORTAL_INVOICE_NOT_FOUND = "Fatura não encontrada"
    const val PARENT_PORTAL_NO_RECEIPT = "Esta fatura ainda não tem recibo"
    const val PARENT_PORTAL_NO_PAYMENT_NOTE = "Esta fatura não tem nota de pagamento"
    const val PARENT_PORTAL_STALE = "Os dados foram alterados entretanto. Recarregue a página e volte a guardar."
    const val PARENT_PORTAL_ARCHIVED_CONTACTS_ONLY =
        "Enquanto não tiver atletas inscritos, só pode alterar os seus contactos."
    const val PARENT_PORTAL_CHILD_LOCKED = "Os dados deste atleta só podem ser alterados depois de renovar a inscrição."
    const val PARENT_PORTAL_EMAIL_SAME = "Este já é o seu email de acesso."
    const val PARENT_PORTAL_EMAIL_REQUEST_PENDING = "Já tem um pedido de alteração de email à espera da secretaria."
    const val PARENT_CHANGE_NOT_FOUND = "Alteração não encontrada"
    const val PARENT_PORTAL_CC_VALIDITY_REQUIRED = "Indique a validade do novo documento de identificação."
    const val PARENT_PORTAL_CC_VALIDITY_PAST =
        "A validade do novo documento de identificação tem de ser uma data futura."
    const val PARENT_CHANGE_NOT_PENDING = "Este pedido já foi tratado."

    // Season
    const val SEASON_NOT_FOUND = "Época não encontrada"
    const val SEASON_NO_ACTIVE = "Nenhuma época ativa definida"
    const val SEASON_INVALID_FORMAT = "Formato de época inválido. Use YYYY/YYYY (ex: 2027/2028)"
    const val SEASON_NAME_REQUIRED_FOR_PERIOD = "Nome da época é obrigatório para o filtro por época"
    const val SEASON_ALREADY_EXISTS = "A época %s já existe"
    const val SEASON_NOT_NEXT = "A nova época tem de ser %s, a seguir a %s."
    const val SEASON_HAS_ENROLLMENTS = "Não é possível eliminar a época %s: tem %d inscrição(ões)."
    const val SEASON_COPY_NOT_PREVIOUS = "Só pode copiar atividades da época anterior, %s."

    // Activity
    const val ACTIVITY_NOT_FOUND = "Atividade não encontrada: %s"
    const val ATHLETE_NOT_ELIGIBLE = "Atleta não elegível para %s"
    const val ACTIVITY_NOT_FOUND_FOR_SELECTION = "Atividade não encontrada para %s / %s na época %s"
    const val ACTIVITY_FULL = "A atividade %s / %s atingiu a lotação máxima"
    const val ACTIVITY_PRICE_MISMATCH =
        "Já existe uma atividade %s / %s nesta época com um preço diferente (%s EUR). " +
            "Atividades da mesma modalidade e escalão devem ter o mesmo preço."

    const val ACTIVITY_SCHEDULE_TIME_INVALID = "Hora inválida (use HH:mm)"
    const val ACTIVITY_SCHEDULE_END_BEFORE_START = "A hora de fim tem de ser depois da hora de início (%s-%s)"
    const val ACTIVITY_DUPLICATE = "Já existe uma atividade %s / %s nesta época com o mesmo horário e local"
    const val ACTIVITY_COACH_INELIGIBLE = "%s não pode ser treinador de %s (inativo, staff ou sem a modalidade)"
    const val ACTIVITY_BIRTH_YEAR_INVALID = "Ano de nascimento inválido: %s (entre %s e %s)"
    const val ACTIVITY_BIRTH_YEAR_DUPLICATE = "Ano de nascimento repetido: %s"

    // Athlete
    const val ATHLETE_NOT_FOUND = "Atleta não encontrado: %s"
    const val ATHLETE_SELF_SIBLING = "Um atleta não pode ser irmão de si próprio"
    const val ATHLETE_ALREADY_ARCHIVED = "O/A atleta já está arquivado/a"
    const val ATHLETE_NOT_ARCHIVED = "O/A atleta não está arquivado/a"
    const val ATHLETE_ERASED = "Os dados deste/a atleta foram apagados; não pode ser reposto/a nem alterado/a"
    const val ATHLETE_DELETE_NOT_ARCHIVED = "Arquive o/a atleta antes de o/a eliminar definitivamente"
    const val ATHLETE_HAS_PENDING_PURCHASES = "Não é possível eliminar: há compras por concluir (%s)."
    const val PARENT_ERASED = "Os dados deste encarregado de educação foram apagados"
    const val PARENT_DELETE_NOT_ARCHIVED = "Arquive o encarregado de educação antes de o eliminar definitivamente"
    const val ATHLETE_SAME_GUARDIAN = "Este já é o encarregado de educação do/a atleta"
    const val COACH_GUARDIAN_NO_EMAIL = "O treinador precisa de um email para ser encarregado de educação"
    const val COACH_GUARDIAN_AMBIGUOUS =
        "Há vários encarregados de educação com o NIF deste treinador. Escolha o certo em \"Existente\"."
    const val COACH_GUARDIAN_RELATION_REQUIRED = "Indique a relação do treinador com o/a atleta"
    const val ATHLETE_GUARDIAN_REQUIRED = "Indique o novo encarregado de educação (existente ou novo)"
    const val CO_GUARDIAN_REQUIRED = "Indique o co-encarregado (existente ou novo)"
    const val CO_GUARDIAN_IS_MAIN = "Este já é o encarregado de educação principal do/a atleta"
    const val CO_GUARDIAN_EXISTS = "Este encarregado já acompanha o/a atleta"
    const val CO_GUARDIAN_NOT_FOUND = "Co-encarregado não encontrado"
    const val ATHLETE_ARCHIVE_ENROLLMENT_MISMATCH = "A inscrição %s não é uma inscrição ativa deste/a atleta"

    // Parent
    const val PARENT_NOT_FOUND = "Encarregado de educação não encontrado: %s"
    const val PARENT_EMAIL_EXISTS = "Já existe um encarregado de educação com o email '%s'"
    const val PARENT_ALREADY_DELETED = "O encarregado de educação já está arquivado"
    const val PARENT_HAS_ACTIVE_ATHLETES =
        "Não é possível arquivar: o encarregado de educação ainda tem atletas ativos (%s). Arquive-os primeiro."
    const val PARENT_HAS_PENDING_PURCHASES =
        "Não é possível arquivar: há compras por concluir (%s)."
    const val PARENT_NOT_DELETED = "Encarregado de educação não está arquivado: %s"

    // Coach
    const val COACH_NOT_FOUND = "Treinador não encontrado: %s"
    const val COACH_ID_REQUIRED = "ID do treinador é obrigatório"
    const val COACH_SPORT_INVALID = "Modalidade desconhecida: %s"
    const val COACH_EMAIL_INVALID = "Email inválido"
    const val LOGIN_EMAIL_TAKEN = "Este email já tem uma conta"
    const val COACH_EMAIL_TAKEN = "Já existe um treinador com este email"
    const val COACH_IS_HEAD_COACH =
        "%s é treinador principal de uma atividade; escolha outro treinador antes de passar a staff"
    const val COACH_STAFF_NO_ACCOUNT = "O staff não tem conta de acesso; só os treinadores podem ser convidados"
    const val COACH_INACTIVE = "O treinador está desativado"
    const val COACH_ALREADY_HAS_ACCOUNT = "Este treinador já tem conta de acesso"
    const val COACH_NO_ACCOUNT = "Este treinador não tem conta de acesso"
    const val COACH_EMAIL_REQUIRED = "O treinador necessita de um email para criar conta"
    const val COACH_EMAIL_LOCKED = "Este treinador tem conta de acesso: o email não pode ficar vazio"
    const val COACH_FAMILY_NAME_REQUIRED = "Indique o nome próprio e o apelido do treinador antes de o convidar"
    const val COACH_ALREADY_SIGNED_IN = "O treinador já definiu a palavra-passe; não é preciso reenviar o convite"
    const val COACH_PROFILE_INCOMPLETE = "Faltam dados para concluir o perfil: %s"
    const val COACH_DOCUMENT_NOT_YOURS = "Este documento não pertence ao seu perfil"
    const val COACH_IN_USE =
        "Não é possível eliminar este treinador: %s. Mude-o ou remova-o primeiro, ou desative-o em vez de o eliminar"
    const val COACH_IN_USE_ACTIVITIES = "é o treinador de %s"
    const val COACH_IN_USE_ORDERS = "tem encomendas de equipamento (%s)"
    const val NON_NEGATIVE = "Não pode ser negativo"
    const val COMPETITION_POSITION = "A posição tem de ser 1 ou mais"
    const val COMPETITION_NOT_FOUND = "Esta competição não existe nesta equipa"

    // Team
    const val TEAM_NOT_FOUND = "Equipa não encontrada: %s"
    const val TEAM_NAME_EXISTS = "Já existe uma equipa com o nome '%s' nesta atividade"
    const val ATTENDANCE_ONLY_TRAINING = "A presença só se regista em treinos."
    const val ATTENDANCE_NOT_YET = "As presenças abrem no dia do treino."
    const val ATTENDANCE_ROW_INVALID = "Linha de presenças inválida: indique um atleta ou o nome de quem experimenta."
    const val ATTENDANCE_NOT_IN_SQUAD = "O atleta não pertence ao plantel. Adicione-o como convidado."
    const val ATTENDANCE_DUPLICATE = "Há atletas repetidos nas presenças."
    const val ATTENDANCE_RPE = "O esforço vai de 0 a 10."
    const val ATTENDANCE_MINUTES = "Os minutos treinados não podem passar a duração do treino."
    const val ATTENDANCE_WELLNESS = "O bem-estar vai de 1 a 7, nas quatro perguntas."
    const val ATTENDANCE_TOO_MANY = "Demasiadas linhas nas presenças."
    const val GAME_OPPONENT_REQUIRED = "Indique o adversário do jogo."
    const val GAME_HALF_MINUTES = "Cada parte dura 20, 25 ou 30 minutos."
    const val GAME_RESULT_INVALID = "O resultado não pode ter valores negativos."
    const val GAME_SETS_INVALID =
        "Um jogo tem de 1 a 5 sets, cada um com um vencedor, e não pode acabar empatado em sets."
    const val LIBRARY_SPORT_INVALID = "Não há biblioteca de exercícios para %s."
    const val GAME_SETS_NOT_USED = "Os resultados por sets são só para equipas de voleibol."
    const val CALL_UP_ONLY_GAME = "A convocatória só existe para jogos."
    const val CALL_UP_MAX = "O número máximo de convocados vai de 1 a 30."
    const val CALL_UP_NOT_IN_SQUAD = "O atleta não pertence ao plantel. Adicione-o como convidado."
    const val CALL_UP_DUPLICATE = "Há atletas repetidos na convocatória."
    const val CALL_UP_STALE = "A convocatória foi alterada por %s. Recarregue para ver a versão mais recente."
    const val CALL_UP_STALE_ANON = "A convocatória foi alterada entretanto. Recarregue para ver a versão mais recente."
    const val LIVE_ONLY_GAME = "O jogo ao vivo só existe para jogos."
    const val LIVE_DEVICE_REQUIRED = "Falta a identificação do dispositivo."
    const val LIVE_LOCK_HELD = "%s está a registar este jogo. Use \"Assumir registo\" para continuar neste dispositivo."
    const val LIVE_LOCK_NOT_HELD = "Este dispositivo não está a registar o jogo. Assuma o registo primeiro."
    const val LIVE_EVENT_INVALID = "Evento inválido: %s."
    const val LIVE_EVENT_NOT_FOUND = "Evento do jogo não encontrado."
    const val LIVE_NOT_STARTED = "O jogo ainda não começou."
    const val GAME_ONLY = "Isto só existe para jogos."
    const val MEDIA_URL_INVALID = "Indique um link https válido."
    const val WHATSAPP_GROUP_LINK_INVALID = "O link do grupo tem de começar por https://chat.whatsapp.com/."
    const val MEDIA_OFFSET_INVALID = "O início do jogo no vídeo não pode ser negativo."
    const val MEDIA_NOT_FOUND = "Ligação não encontrada."
    const val EVENT_NOT_FOUND = "Evento não encontrado"
    const val EVENT_REQUIRED = "Indique o tipo, o início e o fim do evento."
    const val EVENT_TIMES = "O fim do evento tem de ser depois do início."
    const val EVENT_REPEAT_UNTIL = "Repita até um dia entre a data do evento e %s semanas depois."
    const val EVENT_STALE = "Este evento foi alterado por %s. Recarregue para ver a versão mais recente."
    const val EVENT_STALE_ANON = "Este evento foi alterado entretanto. Recarregue para ver a versão mais recente."
    const val CALENDAR_RANGE = "Indique um intervalo de datas válido, até %s dias."
    const val TRAINING_OUTSIDE_SEASON = "Os treinos desta época vão de %s a %s. Escolha um dia dentro desse período."
    const val TRAINING_OVERLAP = "Já há um treino a essa hora (%s, %s–%s). Escolha outra hora."
    const val TRAINING_PERIOD = "O período de treinos tem de ter fim depois do início, até %s dias."
    const val NOTE_KEY_INVALID = "Período inválido para a nota."
    const val BLACKOUT_NOT_FOUND = "Período não encontrado"
    const val BLACKOUT_DATES = "A data de fim não pode ser anterior à de início."
    const val SEASON_NAME_INVALID = "Época inválida: %s"
    const val FUNCTION_DOC_NOT_FOUND = "A equipa de origem ainda não tem este documento"
    const val FUNCTION_DOC_STALE =
        "Este documento foi alterado por %s. Recarregue a página para ver a versão mais recente."
    const val FUNCTION_DOC_STALE_ANON =
        "Este documento foi alterado entretanto. Recarregue a página para ver a versão mais recente."
    const val FUNCTION_DOC_MOMENTS = "Indique entre 1 e %s momentos, cada um com nome (até %s letras)."
    const val FUNCTION_DOC_MOMENT_DUPLICATE = "Há momentos repetidos."
    const val FUNCTION_DOC_COLUMNS = "O documento pode ter no máximo %s colunas."
    const val FUNCTION_DOC_COLUMN_INVALID = "Coluna inválida: indique uma pessoa da equipa técnica ou um nome."
    const val FUNCTION_DOC_COLUMN_DUPLICATE = "Há colunas repetidas."
    const val FUNCTION_DOC_TASKS = "Cada célula pode ter até %s tarefas de %s letras."
    const val FUNCTION_DOC_NOTES = "As notas podem ter até %s letras."
    const val JERSEY_NUMBER_TAKEN = "O número %s já está atribuído a outro atleta desta equipa"
    const val STAFF_FUNCTION_REQUIRED = "Indique pelo menos uma função"
    const val STAFF_FUNCTION_LABEL_REQUIRED = "Indique o nome da função \"Outro\""
    const val STAFF_ROLE_REQUIRED = "Indique pelo menos uma função do staff"
    const val STAFF_ROLE_INVALID = "Função inválida para staff: %s"
    const val STAFF_FUNCTION_NOT_A_ROLE = "%s não tem a função %s; acrescente-a ao staff primeiro"
    const val STAFF_ROLE_IN_USE = "%s ainda tem funções nestas equipas: %s"
    const val STAFF_MEMBER_NOT_ON_TEAM = "Esta pessoa não pertence à equipa técnica"
    const val STAFF_ALREADY_ON_TEAM = "Esta pessoa já pertence à equipa técnica"
    const val STAFF_CANNOT_REMOVE_SELF = "Não pode remover-se a si próprio da equipa técnica"
    const val TEAM_ATHLETE_NOT_ENROLLED = "%s: sem inscrição ativa em %s nesta época"
    const val TEAM_ATHLETE_BEFORE_MIN_YEAR = "%s: nasceu em %s, antes do ano mínimo da equipa (%s)"
    const val TEAM_ATHLETES_REJECTED = "Não foi possível adicionar à equipa: %s"
    const val ROSTER_SPORT_NO_JERSEY_NUMBERS = "%s não usa números de camisola"
    const val ROSTER_POSITION_NOT_USED = "Essa posição não existe para %s %s."
    const val ROSTER_POSITION_COACH_ONLY = "A posição é definida pelo treinador"
    const val TEAM_ATHLETE_NOT_MEMBER = "%s já não está na equipa %s. Atualize a página."

    // Enrollment / Submission
    const val ENROLLMENT_NOT_FOUND = "Inscrição não encontrada: %s"
    const val ENROLLMENT_CONSENTS_REQUIRED = "Os consentimentos obrigatórios devem ser aceites"
    const val ENROLLMENT_ACTIVITY_ALREADY_ENROLLED = "Atleta já está inscrito em %s - %s"
    const val ENROLLMENT_ATHLETE_ALREADY_ENROLLED_SEASON = "Atleta já tem inscrições ativas na época atual"
    const val ENROLLMENT_NO_CHANGES = "Deve adicionar ou remover pelo menos uma atividade"

    // Sport / Location / Program
    const val SPORT_ALREADY_EXISTS = "Modalidade já existe: %s"
    const val SPORT_NOT_FOUND = "Modalidade não encontrada: %s"
    const val SPORT_INVALID = "Modalidade inválida: %s"
    const val LOCATION_ALREADY_EXISTS = "Local já existe: %s"
    const val LOCATION_NOT_FOUND = "Local não encontrado: %s"
    const val PROGRAM_ALREADY_EXISTS = "Programa já existe: %s"
    const val PROGRAM_NOT_FOUND = "Programa não encontrado: %s"

    // Equipment / Order
    const val EQUIPMENT_ITEM_NOT_FOUND = "Artigo não encontrado: %s"
    const val EQUIPMENT_ITEM_INACTIVE = "O artigo \"%s\" já não está disponível"
    const val EQUIPMENT_IMAGE_INVALID = "Imagem de artigo inválida"
    const val EQUIPMENT_KIT_NOT_FOUND = "Kit não encontrado: %s"
    const val EQUIPMENT_KIT_NAME_REQUIRED = "O nome do kit é obrigatório"
    const val EQUIPMENT_KIT_EXISTS = "Já existe um kit com o nome %s"
    const val EQUIPMENT_KIT_DUPLICATE = "O kit %s aparece mais do que uma vez no pedido"
    const val EQUIPMENT_KIT_EMPTY = "O kit %s não tem artigos ativos"
    const val EQUIPMENT_ORDER_NOT_FOUND = "Encomenda não encontrada: %s"
    const val EQUIPMENT_SIZE_REQUIRED = "Tamanho obrigatório para: %s"
    const val EQUIPMENT_SIZE_CHOICE_REQUIRED = "Escolha um tamanho"
    const val EQUIPMENT_SIZE_INVALID = "Tamanho inválido '%s' para: %s"
    const val EQUIPMENT_STATUS_INVALID = "Estado inválido: %s"
    const val EQUIPMENT_SELECT_MINIMUM_QUANTITY = "Deve selecionar pelo menos um artigo"
    const val EQUIPMENT_RECIPIENT_REQUIRED = "Deve indicar um atleta, treinador ou nome do destinatário"
    const val EQUIPMENT_ORDERS_NOT_FOUND = "Algumas encomendas não foram encontradas"
    const val EQUIPMENT_DELIVERY_CANCELLED = "Uma encomenda cancelada não pode ser entregue"
    const val EQUIPMENT_DELIVERY_LINE_INVALID = "Linha da encomenda inválida"
    const val EQUIPMENT_DELIVERY_STATUS_DERIVED =
        "\"Entregue em parte\" resulta das linhas entregues: marque as linhas em vez de escolher o estado"
    const val EQUIPMENT_DELIVERY_GO_BACK =
        "A encomenda já tem artigos entregues: desmarque-os primeiro para mudar o estado"
    const val EQUIPMENT_DELIVERY_DELETE =
        "A encomenda já tem artigos entregues: desmarque-os ou retire só os artigos por entregar"
    const val EQUIPMENT_DELIVERY_LINE_LOCKED = "O artigo \"%s\" já foi entregue e não pode ser retirado nem alterado"

    // Document
    const val DOCUMENT_NOT_FOUND = "Documento não encontrado"
    const val CC_VALIDITY_PAST = "A validade do novo documento de identificação tem de ser hoje ou uma data futura."
    const val CC_VALIDITY_NOT_A_CARD = "Só o documento de identificação tem validade."
    const val DOCUMENT_FILE_NOT_FOUND = "Ficheiro não encontrado no armazenamento"
    const val DOCUMENT_CONTENT_MISMATCH = "O ficheiro não corresponde ao tipo indicado."
    const val DOCUMENT_ALREADY_EXISTS = "Já existe um documento deste tipo para este registo"

    // News
    const val NEWS_ARTICLE_NOT_FOUND = "Notícia não encontrada: %s"
    const val NEWS_IMAGE_INVALID = "Imagem de notícia inválida"

    // Fee suspension
    const val FEE_SUSPENSION_NOT_FOUND = "Suspensão não encontrada: %s"
    const val FEE_SUSPENSION_END_BEFORE_START = "Data de fim não pode ser anterior à data de início"

    // Ferias desportivas
    const val FERIAS_EDITION_NOT_FOUND = "Edição de férias desportivas não encontrada: %s"
    const val FERIAS_EDITION_TIMEFRAME = "Deve selecionar pelo menos um período"
    const val FERIAS_HEALTH_DECLARATION_REQUIRED =
        "É necessário aceitar as declarações de aptidão física do menor"
    const val FERIAS_CHILD_IS_ATHLETE =
        "Esta criança já é atleta da ADCCA. Escolha \"Atleta ADCCA\" para usar o preço de atleta."
    const val FERIAS_CHILD_NIF_REQUIRED = "O NIF da criança é obrigatório"
    const val FERIAS_CHILD_AGE =
        "As Férias Desportivas destinam-se a crianças dos 6 (1.º ano) aos 13 anos (7.º ano)"
    const val FERIAS_DAY_NOT_OPEN =
        "O dia %s não tem Férias Desportivas: está fora da edição, é fim de semana, feriado ou dia encerrado"
    const val FERIAS_DAY_TOO_LATE = "Pelo formulário só pode inscrever a partir de amanhã. Contacte o clube."
    const val FERIAS_CHILD_OTHER_GUARDIAN =
        "Esta criança já foi inscrita nesta edição por outro encarregado de educação. Contacte o clube."
    const val FERIAS_EDITION_EXISTS = "Já existe uma edição deste tipo nesta época"
    const val FERIAS_BOOKED_DAYS_SHUT =
        "Há inscrições com dias que a edição deixaria de ter (%s). Retire esses dias das inscrições primeiro."
    const val FERIAS_OFFER_NOT_FOUND = "Oferta de vaga não encontrada"
    const val FERIAS_OFFER_CLOSED = "Esta oferta de vaga já não está aberta"
    const val FERIAS_ENROLLMENT_HAS_REFUNDS =
        "Esta inscrição tem reembolsos registados e não pode ser apagada. Cancele-a em vez disso."
    const val FERIAS_NOT_WAITING = "Esta inscrição não está em lista de espera"
    const val FERIAS_NO_PLACE_FOR_WAITING = "Ainda não há vaga para nenhum dos dias em lista de espera"
    const val FERIAS_REFUND_NOT_FOUND = "Reembolso não encontrado: %s"
    const val FERIAS_NO_DAYS_LEFT = "Uma inscrição tem de ter pelo menos um dia. Para a retirar, cancele-a."
    const val FERIAS_BOOKING_NOT_EDITABLE =
        "Esta inscrição está cancelada ou em lista de espera e não pode ser alterada"
    const val FERIAS_EDUCATOR_PERCENT = "O desconto de filho de educador deve estar entre 1% e 100%"
    const val FERIAS_SIBLING_REPEATED =
        "Cada criança da inscrição tem de ser diferente: os irmãos não podem repetir o NIF " +
            "nem o nome e a data de nascimento"
    const val FERIAS_SIBLING_PERCENT = "O desconto de irmãos deve estar entre 1% e 100%"
    const val FERIAS_NO_SIBLING_DISCOUNT = "Esta edição não tem desconto de irmãos"
    const val FERIAS_SIBLINGS_SAME_EDITION = "Escolha pelo menos um irmão inscrito na mesma edição"
    const val FERIAS_DAYS_FULL = "Já não há vagas para: %s"
    const val FERIAS_DAY_PRICE_MISSING = "Preço por dia não configurado para esta edição"
    const val FERIAS_ENROLLMENT_NOT_FOUND = "Inscrição de férias desportivas não encontrada: %s"

    // Colónias
    const val COLONIAS_EDITION_NOT_FOUND = "Edição das Colónias não encontrada: %s"

    // Invoice
    const val INVOICE_NOT_FOUND = "Fatura não encontrada: %s"
    const val INVOICE_NOT_FOR_ENROLLMENT = "A fatura %s não contém encargos desta inscrição"
    const val INVOICE_ADJUSTMENT_AMOUNT_REQUIRED = "É necessário indicar o valor para esta ação"
    const val INVOICE_ADJUSTMENT_INVALID_FOR_PAID =
        "Numa fatura paga só é possível manter ou emitir crédito"
    const val INVOICE_ADJUSTMENT_INVALID_FOR_UNPAID =
        "Só é possível emitir crédito em faturas já pagas"
    const val INVOICE_CANNOT_CANCEL_PAID =
        "Não é possível cancelar uma fatura já paga. Use o fluxo de reembolso."
    const val INVOICE_ALREADY_CANCELLED = "A fatura já está cancelada"
    const val INVOICE_NOT_AWAITING_PAYMENT = "Só é possível marcar como paga uma fatura por pagar"

    // Financial categories / entries
    const val FINANCIAL_CATEGORY_NOT_FOUND = "Categoria financeira não encontrada: %s"
    const val FINANCIAL_CATEGORY_DUPLICATE = "Já existe uma categoria com o nome '%s' do tipo '%s'"
    const val FINANCIAL_CATEGORY_HAS_ENTRIES = "Não é possível eliminar a categoria '%s' porque tem entradas associadas"
    const val FINANCIAL_CATEGORY_SYSTEM_PROTECTED = "A categoria '%s' é do sistema e não pode ser eliminada"
    const val FINANCIAL_CATEGORY_SYSTEM_TYPE_LOCKED = "A categoria '%s' é do sistema e o seu tipo não pode ser alterado"
    const val FINANCIAL_CATEGORY_NO_MANUAL_ENTRIES =
        "A categoria '%s' é preenchida pelas faturas e não aceita entradas manuais"
    const val FINANCIAL_ENTRY_NOT_FOUND = "Entrada financeira não encontrada: %s"
    const val FINANCIAL_CATEGORY_ID_REQUIRED = "Categoria é obrigatória"
    const val FINANCIAL_DESCRIPTION_REQUIRED = "Descrição é obrigatória"
    const val FINANCIAL_AMOUNT_POSITIVE = "Valor deve ser positivo"
    const val FINANCIAL_DATE_REQUIRED = "Data é obrigatória"
    const val FINANCIAL_TYPE_REQUIRED = "Tipo é obrigatório"
    const val COACH_PAYMENT_NOT_FOUND = "Pagamento de treinador não encontrado: %s"

    // Validation fallbacks
    const val VALIDATION_INVALID_VALUE = "Valor inválido"
    const val VALIDATION_INVALID_INPUT = "Dados de entrada inválidos"
    const val REQUEST_UNREADABLE =
        "Não foi possível ler os dados enviados. Verifique os campos preenchidos (datas e valores) e tente novamente."
    const val UPLOAD_TOO_LARGE = "O ficheiro é demasiado grande."

    // DTO validation — athlete
    const val ATHLETE_GENDER_INVALID = "Género deve ser M ou F"
    const val ATHLETE_BIRTH_DATE_PAST = "Data de nascimento deve ser no passado"
    const val ATHLETE_HEIGHT_POSITIVE = "Altura deve ser positiva"
    const val ATHLETE_WEIGHT_POSITIVE = "Peso deve ser positivo"
    const val ATHLETE_HEIGHT_MAX = "Altura deve ser no máximo 250 cm"
    const val ATHLETE_WEIGHT_MAX = "Peso deve ser no máximo 200 kg"
    const val ATHLETE_ZIP_CODE_INVALID = "Código postal inválido"
    const val ATHLETE_SCHOOL_YEAR_REQUIRED = "Ano escolar é obrigatório"

    // DTO validation — parent
    const val PARENT_EMAIL_REQUIRED = "Email é obrigatório"
    const val PARENT_EMAIL_INVALID = "Email inválido"
    const val PARENT_RELATION_REQUIRED = "Grau de parentesco é obrigatório"
    const val PARENT_RELATION_INVALID = "Grau de parentesco inválido"
    const val PARENT_DATA_REQUIRED = "Dados do encarregado de educação são obrigatórios"

    // DTO validation — enrollment
    const val ENROLLMENT_ATHLETE_DATA_REQUIRED = "Dados do atleta são obrigatórios"
    const val ENROLLMENT_SELECTIONS_REQUIRED = "Deve selecionar pelo menos uma atividade"
    const val ENROLLMENT_COACH_CHILD_INFO_REQUIRED = "Informação sobre filho de treinador é obrigatória"
    const val ENROLLMENT_CALDINHAS_INFO_REQUIRED = "Informação sobre aluno das Caldinhas é obrigatória"
    const val ENROLLMENT_CONSENT_CANCEL_REQUIRED = "Consentimento de cancelamento é obrigatório"
    const val ENROLLMENT_CONSENT_DATA_REQUIRED = "Consentimento de dados é obrigatório"
    const val ENROLLMENT_CONSENT_WHATSAPP_REQUIRED = "Consentimento WhatsApp é obrigatório"
    const val ENROLLMENT_CONTACT_REQUIRED = "Contacto é obrigatório"

    // DTO validation — activity
    const val ACTIVITY_SCHEDULE_REQUIRED = "Horário é obrigatório"
    const val ACTIVITY_LOCATION_REQUIRED = "Local é obrigatório"
    const val ACTIVITY_PROGRAM_REQUIRED = "Programa é obrigatório"
    const val ACTIVITY_INSURANCE_FEE_POSITIVE = "Valor do seguro deve ser positivo"
    const val ACTIVITY_ENROLLMENT_FEE_POSITIVE = "Valor da inscrição anual deve ser positivo"
    const val ACTIVITY_MAX_ATHLETES_POSITIVE = "O número máximo de atletas deve ser positivo"

    // DTO validation — schedules content
    const val SCHEDULES_INFO_ITEM_TOO_LONG = "Cada nota deve ter no máximo %d caracteres"
    const val CC_VALIDITY_MISSING = "O atleta não tem validade do documento de identificação registada"

    // DTO validation — document
    const val DOCUMENT_ENTITY_TYPE_REQUIRED = "Tipo de entidade é obrigatório"
    const val DOCUMENT_ENTITY_TYPE_INVALID = "Tipo de entidade inválido"
    const val DOCUMENT_ENTITY_ID_REQUIRED = "ID da entidade é obrigatório"
    const val DOCUMENT_TYPE_REQUIRED = "Tipo de documento é obrigatório"
    const val DOCUMENT_TYPE_INVALID = "Tipo de documento inválido"
    const val DOCUMENT_CONTENT_TYPE_REQUIRED = "Tipo de conteúdo é obrigatório"
    const val DOCUMENT_CONTENT_TYPE_INVALID = "Tipo de ficheiro não suportado"
    const val DOCUMENT_FILE_SIZE_REQUIRED = "Tamanho do ficheiro é obrigatório"
    const val DOCUMENT_FILE_SIZE_POSITIVE = "Tamanho do ficheiro deve ser positivo"

    // DTO validation — equipment
    const val EQUIPMENT_ITEM_ID_REQUIRED = "ID do artigo é obrigatório"
    const val EQUIPMENT_QUANTITY_MIN = "Quantidade mínima é 1"
    const val EQUIPMENT_QUANTITY_MAX = "Quantidade máxima é 50"
    const val EQUIPMENT_KIT_ITEM_QUANTITY = "Cada artigo do kit leva entre 1 e 10 unidades"
    const val EQUIPMENT_ITEMS_REQUIRED = "Deve selecionar pelo menos um artigo"
    const val EQUIPMENT_STATUS_REQUIRED = "Estado é obrigatório"
    const val EQUIPMENT_ORDERS_REQUIRED = "Deve selecionar pelo menos uma encomenda"

    // DTO validation — fee suspension
    const val PARENT_CREDIT_VALUE_REQUIRED = "Valor é obrigatório"

    // DTO validation — férias desportivas
    const val FERIAS_TYPE_REQUIRED = "Tipo é obrigatório"
    const val FERIAS_SELECTIONS_REQUIRED = "Deve selecionar pelo menos um período"

    const val ENROLLMENT_ALREADY_CANCELLED = "Inscrição já está cancelada"
    const val ENROLLMENT_NOT_CANCELLED = "A inscrição não está cancelada"
    const val COLONIAS_EDITION_STARTED = "Esta edição das Colónias já começou: as inscrições online fecharam."
    const val COLONIAS_EDITION_MONTH_LOCKED =
        "Esta edição já tem inscrições: as datas podem mudar dentro do mesmo mês, mas não para outro mês."
    const val COLONIAS_NOTHING_TO_BILL = "Esta inscrição das Colónias não tem nada por faturar."
    const val COLONIAS_SCHOOL_YEAR = "As Colónias são para alunos do 3.º e do 4.º ano."
    const val COLONIAS_CHILD_ALREADY_ENROLLED =
        "Esta criança já tem inscrição nesta edição das Colónias. Veja as inscrições no portal do encarregado."
    const val CAMP_CHILD_ALREADY_ENROLLED =
        "Esta criança já tem inscrição nesta edição para os dias escolhidos. " +
            "Veja as inscrições no portal do encarregado."
    const val ENROLLMENT_CHILD_ALREADY_ENROLLED =
        "Esta criança já está inscrita nesta época. Para juntar uma atividade, use «Adicionar atividade»."
    const val STAFF_COACHES_ADMIN_ONLY = "Só a direção pode juntar ou retirar treinadores da equipa."
    const val EQUIPMENT_OVERRIDE_INVOICED =
        "Esta encomenda já está faturada. Para mudar o valor, anule a fatura e volte a emiti-la."
    const val EQUIPMENT_ITEMS_INVOICED =
        "Esta encomenda já está faturada. Para mudar os artigos, anule a fatura e volte a emiti-la."
    const val PARENT_PORTAL_BIRTH_DATE_AGE_GROUP =
        "Com esta data de nascimento a criança muda de escalão. Fale com o clube (info@adcca.pt) para a corrigir."
    const val ENROLLMENT_ALREADY_SETTLED = "As faturas desta inscrição já foram acertadas"
    const val INVOICE_ADJUSTMENT_DUPLICATE = "Cada fatura só pode ter uma decisão"

    // Enrollment reassignment (duplicate resolution)
    const val ENROLLMENT_REASSIGN_SAME_ATHLETE = "A inscrição já pertence a este atleta"
    const val ENROLLMENT_REASSIGN_TARGET_ALREADY_ENROLLED =
        "O atleta de destino já está inscrito em %s - %s"
    const val MERGE_PARENT_NOT_OF_PAIR = "O encarregado de educação tem de ser o de um dos dois atletas"
    const val MERGE_KEEP_NOT_OF_PAIR = "O atleta a manter tem de ser um dos dois do par"
    const val MERGE_SAME_ACTIVITY = "Os dois atletas estão inscritos em %s; cancele uma das inscrições primeiro"
    const val DUPLICATE_REVIEW_NOT_FOUND = "Revisão de duplicado não encontrada: %s"

    // Discount declarations recorded on parent-submitted enrollments for admin review
    const val CLAIMED_SIBLING_DISCOUNT =
        "[Declarado pelo encarregado] Tem irmão(s) inscrito(s) — verificar desconto de irmão."
    const val CLAIMED_COACH_CHILD_DISCOUNT =
        "[Declarado pelo encarregado] É filho(a) de treinador — verificar desconto."
    const val ATTACHMENT_OWN_ENDPOINT = "Os anexos de faturas são geridos na própria entrada ou fatura"
    const val ATTACHMENT_LIMIT = "Cada registo aceita no máximo %d faturas anexadas"
    const val ATTACHMENT_NOT_FOUND = "Anexo não encontrado"
    const val UPLOAD_NOT_ALLOWED = "Não tem permissão para enviar documentos para este registo"
    const val RATE_LIMITED = "Demasiados pedidos. Tente novamente dentro de alguns minutos."
    const val EDITION_DATES_INVALID = "A data de fim não pode ser anterior à data de início"
    const val EDITION_HAS_ENROLLMENTS = "Não é possível apagar uma edição com inscrições; cancele-as ou feche a edição"
    const val INVOICE_ADJUSTMENT_INVALID_FOR_CANCELLED = "Uma fatura anulada não pode ser ajustada"
    const val INVOICE_CREDIT_OUT_OF_RANGE = "O crédito deve ser positivo e não pode exceder %s €"
    const val DATA_CONFLICT = "O pedido entra em conflito com dados existentes"
    const val CONCURRENT_MODIFICATION = "O registo foi alterado entretanto; recarregue e tente novamente"
    const val ENROLLMENT_PAID_CANCEL_FIRST = "Já paga — cancele a inscrição em vez de a eliminar"
    const val EQUIPMENT_ORDER_PAID_CANCEL_FIRST = "Já paga — cancele a encomenda em vez de a eliminar"
    const val BULK_IDS_REQUIRED = "Selecione pelo menos um registo"
    const val BULK_DELETE_FAILED = "Não foi possível eliminar este registo"

    // User management (Cognito accounts)
    const val USER_NOT_FOUND = "Utilizador não encontrado"
    const val USER_CANNOT_CHANGE_SELF = "Não pode retirar o seu próprio acesso"
    const val USER_LAST_ADMIN = "Tem de existir pelo menos um administrador ativo"
    const val USER_NOT_ADMIN = "O utilizador não é administrador"
    const val USER_IS_COACH = "A conta de um treinador gere-se na página do treinador"
    const val USER_INVITE_NOT_PENDING = "O utilizador já definiu a palavra-passe"

    // Exercise library
    const val EXERCISE_NOT_FOUND = "Exercício não encontrado."
    const val EXERCISE_NAME_REQUIRED = "Indique o nome do exercício."
    const val EXERCISE_DESCRIPTION_REQUIRED = "Indique a descrição do exercício."
    const val EXERCISE_FIELD_INVALID = "Há um valor inválido no exercício: %s."
    const val EXERCISE_DIAGRAM_INVALID = "O esquema tem de ser uma imagem carregada."
    const val EXERCISE_DIAGRAM_NOT_YOURS = "Só pode confirmar os esquemas que carregou."

    // Caderno tático: the library of moves and each team's caderno
    const val MOVE_NOT_FOUND = "Jogada não encontrada."
    const val MOVE_VERSION_NOT_FOUND = "Versão da jogada não encontrada."
    const val MOVE_TITLE_REQUIRED = "Indique o nome da jogada."
    const val MOVE_FIELD_INVALID = "Há um valor inválido na jogada: %s."
    const val MOVE_NEEDS_DRAWING = "Desenhe pelo menos um passo ou carregue uma imagem."
    const val MOVE_NOT_EDITABLE =
        "Só quem criou a jogada, um administrador ou a equipa técnica que a usa a pode alterar. Copie-a para editar."
    const val MOVE_ONLY_AUTHOR_DELETES = "Só quem criou a jogada a pode apagar."
    const val MOVE_IN_USE = "A jogada está num caderno. Tire-a de lá antes de a apagar."
    const val PLAYBOOK_FUTSAL_ONLY = "O caderno tático é só para equipas de futsal."
    const val FEATURE_NOT_FOR_TEAM = "Esta funcionalidade não existe para equipas de %s %s."
    const val SESSIONS_RANGE_INVALID = "Intervalo de datas inválido (no máximo 31 dias)."
    const val PLAYBOOK_STALE = "Outro treinador guardou este caderno. Recarregue a página."
    const val PLAYBOOK_INVALID = "Há um valor inválido no caderno: %s."
    const val GAME_PLAN_STALE = "Outro treinador guardou este plano de jogo. Recarregue a página."
    const val GAME_PLAN_INVALID = "Há um valor inválido no plano de jogo: %s."
    const val PLAYBOOK_NOT_FOUND = "Essa equipa não tem caderno tático."

    // Documentação, the coaches' shared manuals, studies and videos
    const val COACH_RESOURCE_NOT_FOUND = "Documento não encontrado."
    const val COACH_RESOURCE_TITLE_REQUIRED = "Indique o título do documento."
    const val COACH_RESOURCE_FILE_INVALID = "Carregue o PDF antes de guardar."
    const val COACH_RESOURCE_FILE_NOT_YOURS = "Só pode confirmar os ficheiros que carregou."
    const val COACH_RESOURCE_NO_COACH = "Só treinadores e administradores podem alterar a documentação."

    // Training plans and templates
    const val PLAN_ONLY_TRAINING = "Só as sessões de treino têm plano."
    const val PLAN_TOO_MANY = "Um plano tem no máximo %s exercícios."
    const val PLAN_GOALS_INVALID = "Uma sessão tem até 3 objetivos, cada um ligado a um princípio do Referencial."
    const val PLAN_DOSE_INVALID = "Há um valor fora dos limites no plano da sessão."
    const val WEEK_OBJECTIVE_TOO_LONG = "Um objetivo da semana é demasiado longo."
    const val WARMUP_NOT_FOUND = "Essa equipa não tem aquecimento próprio."
    const val IMPORT_SOURCE_INVALID = "Só pode importar de outra equipa da mesma modalidade."
    const val WARMUP_STALE = "Outro treinador guardou este aquecimento. Recarregue a página."
    const val WARMUP_BLOCK_INVALID = "Cada bloco precisa de nome e de 1 a 30 minutos."
    const val RATING_INVALID = "Avaliação inválida."
    const val PLAN_PERIOD_INVALID = "Indique o início e o fim do período competitivo, por esta ordem."
    const val BLOCK_NOT_FOUND = "Bloco não encontrado."
    const val BLOCK_NAME_REQUIRED = "Indique o nome do bloco."
    const val BLOCK_DATES_INVALID = "Indique o início e o fim do bloco, por esta ordem."
    const val BLOCK_OBJECTIVE_TOO_LONG = "Cada objetivo do bloco tem até 200 caracteres."
    const val BLOCK_OVERLAPS = "Este bloco sobrepõe-se a outro."
    const val BLOCK_PRINCIPLES_INVALID = "Um bloco trabalha até 2 princípios do Referencial."
    const val PLAN_EXERCISE_INVALID = "Falta o conteúdo de um exercício do plano."
    const val PLAN_STALE = "Este plano foi alterado entretanto. Recarregue a página para ver a versão mais recente."
    const val TEMPLATE_NOT_FOUND = "Modelo de treino não encontrado."
    const val TEMPLATE_NAME_REQUIRED = "Indique o nome do modelo."
    const val TEMPLATE_ONLY_AUTHOR_DELETES = "Só quem criou o modelo o pode apagar."

    // Consents
    const val CONSENT_NO_ENROLLMENT = "O atleta ainda não tem inscrições."

    // Injuries
    const val EMD_INVALID = "Indique o estado do exame médico-desportivo."
    const val MODELO2_INVALID = "Indique se o Modelo 2 foi entregue."
    const val MODELO2_NO_SEASON = "Não há uma época ativa para registar o Modelo 2."
    const val EMD_NO_SEASON = "Não há uma época ativa para registar o exame médico-desportivo."
    const val INJURY_NOT_FOUND = "Lesão não encontrada."
    const val INJURY_ALREADY_OPEN = "O atleta já tem uma lesão em aberto. Termine-a antes de registar outra."
    const val INJURY_DATES = "O fim da lesão não pode ser antes do início."
    const val INJURY_ENDED = "Esta lesão já terminou."
    const val INJURY_STAGE_INVALID = "Essa etapa não existe."
    const val INJURY_NEEDS_CLEARANCE =
        "Numa concussão, as etapas de contacto, o fim do registo e as convocatórias exigem a alta médica de um médico."
    const val INJURY_CLEARANCE_INVALID = "Indique quem deu a alta, a função, a data e o ficheiro."
    const val INJURY_CLEARANCE_FILE = "Carregue o ficheiro da alta médica."
    const val INJURY_GATE_INVALID = "Indique o teste, a data e os dois lados."
    const val INJURY_SET_INVALID = "O set do jogo vai de 1 a 5."
    const val ATHLETE_HISTORY_FORBIDDEN = "Não tem acesso ao histórico deste atleta."

    // Assessments and metrics
    const val ASSESSMENT_NOT_FOUND = "Avaliação não encontrada."
    const val ASSESSMENT_DATE_REQUIRED = "Indique a data da avaliação."
    const val ASSESSMENT_VALUE_INVALID = "Há um resultado inválido: indique o atleta, a prova e um valor."
    const val ASSESSMENT_NOT_IN_SQUAD = "Só se registam resultados de atletas do plantel."
    const val ASSESSMENT_RETEST_INVALID = "Um reteste repete uma avaliação anterior da mesma equipa."
    const val ASSESSMENT_DUPLICATE = "Há resultados repetidos para o mesmo atleta e a mesma prova."
    const val ASSESSMENT_STALE =
        "Esta avaliação foi alterada entretanto. Recarregue a página para ver a versão mais recente."
    const val METRIC_NOT_FOUND = "Prova não encontrada."
    const val METRIC_NAME_REQUIRED = "Indique o nome da prova e se um valor mais alto é melhor."
    const val METRIC_BUILTIN = "As provas do clube não se alteram."
    const val METRIC_ONLY_AUTHOR_EDITS = "Só quem criou esta prova a pode alterar."

    // Ofícios
    const val LETTER_TEMPLATE_NOT_FOUND = "Modelo de ofício não encontrado: %s"
    const val LETTER_TEMPLATE_NAME_REQUIRED = "Indique o nome do modelo."
    const val LETTER_NOT_FOUND = "Ofício não encontrado: %s"
    const val LETTER_ISSUED_LOCKED = "Este ofício já foi emitido e não se altera. Duplique-o para fazer outro."
    const val LETTER_ALREADY_ISSUED = "Este ofício já foi emitido."

    const val CLUB_NOT_FOUND = "Clube não encontrado."
    const val CLUB_NAME_REQUIRED = "Indique o nome do clube."
    const val CLUB_NAME_TAKEN = "Já existe o clube %s."
    const val CLUB_HAS_GAMES = "Este clube tem %d jogos e não pode ser apagado. Junte-o a outro clube."
    const val CLUB_MERGE_SELF = "Escolha outro clube para juntar."
    const val CLUB_MAPS_URL_INVALID = "O link do mapa tem de começar por https://."
    const val CLUB_CREST_INVALID = "Emblema inválido."
    const val GAME_CLUB_REQUIRED = "Escolha o clube adversário."

    // Team gallery
    const val GALLERY_ALBUM_NOT_FOUND = "Álbum não encontrado."
    const val GALLERY_ITEM_NOT_FOUND = "Foto ou vídeo não encontrado."
    const val GALLERY_TEAMS_INVALID = "Escolha equipas desta atividade a que tem acesso."
    const val GALLERY_PHOTO_INVALID = "As fotos chegam em JPEG, já reduzidas pelo browser."
    const val GALLERY_VIDEO_INVALID = "Os vídeos têm de ser MP4, MOV ou WebM, até 5 minutos e 500 MB."
    const val GALLERY_THUMB_TOO_LARGE = "A miniatura tem de ter até 2 MB."
    const val GALLERY_COVER_NOT_PHOTO = "A capa tem de ser uma foto deste álbum."
    const val GALLERY_STAFF_ONLY = "Só a equipa técnica e os administradores alteram a galeria."

    // Loja
    const val SHOP_ARTICLE_GONE = "Este artigo já não está à venda na Loja."
    const val SHOP_ARTICLE_UNAVAILABLE = "%s já não está disponível. Retire do carrinho para continuar."
    const val SHOP_ARTICLE_PRICE = "O artigo \"%s\" precisa de um preço para estar na Loja."
    const val SHOP_ARTICLE_DESCRIPTION_LONG = "A descrição tem de ter até 500 caracteres."
    const val SHOP_QUANTITY_MAX = "Pode comprar até 10 unidades de cada artigo."
    const val SHOP_TOTAL_CHANGED = "Os preços mudaram. O novo total é %s."
    const val SHOP_TOO_MANY_UNPAID =
        "Já tem várias encomendas por pagar com este email. Pague uma delas ou tente de novo daqui a uns dias."
    const val SHOP_EMAIL_REQUIRED = "Email é obrigatório"
    const val SHOP_PHONE_INVALID = "Indique um telemóvel português com 9 algarismos."
    const val SHOP_ORDER_NOT_FOUND = "Encomenda não encontrada."
    const val SHOP_ORDER_NOT_PAID = "Esta encomenda ainda não foi paga."
    const val SHOP_ORDER_CANCELLED = "Esta encomenda foi cancelada e já não pode ser alterada."
    const val SHOP_ORDER_ERASED = "Os dados desta encomenda foram apagados."
    const val SHOP_ERASE_OPEN = "Entregue ou cancele a encomenda, e faça as devoluções, antes de apagar os dados."
    const val SHOP_REFUND_NOT_FOUND = "Devolução não encontrada."
    const val SHOP_REFUND_TOO_MUCH = "Só pode devolver até %s desta encomenda."
    const val SHOP_REFUND_REASON = "Indique o motivo."

    // Payment page
    const val PAYMENT_NOT_FOUND = "Este link de pagamento não existe."
    const val PAYMENT_NOT_OPEN = "Este pagamento já não está em aberto."
    const val PAYMENT_AMOUNT_CHANGED = "O valor mudou para %s. Confirme antes de pagar."
    const val PAYMENT_UNAVAILABLE =
        "Os pagamentos não estão disponíveis neste momento. Nada foi cobrado; tente de novo daqui a pouco."
    const val PAYMENT_MBWAY_FAILED =
        "O MB WAY não aceitou o pedido. Nada foi cobrado; confirme o número ou pague por Multibanco."
    const val PAYMENT_MBWAY_WAITING = "Já há um pedido MB WAY à espera de resposta."
    const val PAYMENT_PHONE_LIMIT =
        "Este número já recebeu vários pedidos. Espere meia hora ou pague por Multibanco."

    // Certification
    const val CERTIFICATION_TEAM_REQUIRED = "Indique a equipa do dossier."
    const val EVALUATION_ROUND_INVALID = "Há só duas avaliações por época."
    const val EVALUATION_NOT_IN_SQUAD = "Só pode avaliar atletas do plantel desta equipa."
}
