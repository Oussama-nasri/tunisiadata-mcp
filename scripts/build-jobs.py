"""Makes src/data/jobs.json: pay by rank for public jobs, from the parameters of OpenFisca Tunisia.

    git clone --depth 1 https://github.com/openfisca/openfisca-tunisia /tmp/of
    python -I scripts/build-jobs.py /tmp/of src/data/jobs.json      (needs pyyaml)

It stops if a base pay leaves the official grid, or if an allowance has no value for 2025: OpenFisca writes 0
when it does not know. `extra` is a monthly allowance that OpenFisca keeps apart or does not have:
90 dinars for primary teachers (decree 2014-3774), 90 (decree 2013-3759) + 150 (decree 2015-1162) for secondary ones.

Left out on purpose:
- Infirmier principal: its allowance never went down in 2007, when a part of every allowance moved to the base pay
  (decree 2007-267), so about 300 dinars are counted twice.
- Agrégés and teachers of physical education: they come out below ordinary teachers, so an allowance is missing.
"""
import json, re, sys
from pathlib import Path
import yaml

ROOT = Path(sys.argv[1]) / 'openfisca_tunisia/parameters/fonction_publique'
# Decree 97-1832 as changed by decree 2007-268: base pay at step 1, and what each of the 24 next steps adds.
GRID = {'A1': (611, 11.5), 'A2': (521.25, 9), 'A3': (443, 8.25), 'B': (360.25, 5.5), 'C': (300.75, 4), 'D': (270.75, 3)}

prim, lyc, eng = 'enseignants_ecoles_primaires', 'enseignants_lycees', 'enseignants_de_langue_anglaise_et_d_informatique'
med, dent, phar, inf, tec = 'medical_hospitalo_sanitaire', 'medecins_dentistes_sante_publique', 'pharmaciens_de_la_sante_publique', 'infirmiers_de_la_sante_publique', 'techniciens_superieurs_de_la_sante_publique'
chu, adm, greffe, soc = 'medecins_hospitalo_universitaires', 'cadres_techniques_administration', 'greffes_juridictions_ordre_judiciaire', 'travailleurs_sociaux'
# id: (corps, extra a month, [(rank or corps/rank, French name)])
JOBS = {
    'primary_teacher': (prim, 90, [('professeur_des_ecoles_primaires', 'Professeur des écoles primaires'), ('professeur_hors_classe_des_ecoles_primaires', 'Professeur hors classe'), ('professeur_principal_des_ecoles_primaires', 'Professeur principal'), ('professeur_principal_hors_classe_des_ecoles_primaires', 'Professeur principal hors classe'), ('professeur_emerite_des_ecoles_primaires', 'Professeur émérite')]),
    'instructor': (prim, 90, [('maitre_principal', 'Maître principal'), ('maitre_dapplication', 'Maître d’application'), ('maitre_dapplication_principal', 'Maître d’application principal'), ('maitre_dapplication_principal_hors_classe', 'Maître d’application principal hors classe')]),
    'secondary_teacher': (lyc, 240, [(f'{eng}/professeur', 'Professeur de l’enseignement secondaire'), ('professeur_de_l_enseignement_hors_classe', 'Professeur hors classe'), ('professeur_de_l_enseignement_secondaire_emerite', 'Professeur émérite'), (f'{eng}/professeur_principal', 'Professeur principal'), ('professeur_de_l_enseignement_principal_hors_classe', 'Professeur principal hors classe'), ('professeur_principal_emerite', 'Professeur principal émérite'), ('professeur_principal_emerite_classe_exceptionnelle', 'Professeur principal émérite, classe exceptionnelle')]),
    'supervisor': ('surveillants_ecoles_preparatoires_lycees', 0, [('surveillant', 'Surveillant'), ('surveillant_principal', 'Surveillant principal'), ('surveillant_principal_hors_classe', 'Surveillant principal hors classe'), ('surveillant_conseiller', 'Surveillant conseiller'), ('surveillant_conseiller_principal', 'Surveillant conseiller principal')]),
    'head_supervisor': ('surveillants_generaux_education', 0, [('surveillant_general', 'Surveillant général'), ('surveillant_general_principal', 'Surveillant général principal'), ('surveillant_general_en_chef', 'Surveillant général en chef'), ('surveillant_general_en_chef_principal', 'Surveillant général en chef principal')]),
    'school_inspector': ('personnels_de_l_inspection_pedagogique', 0, [('inspecteur_des_ecoles_primaires', 'Inspecteur des écoles primaires'), ('inspecteur_des_ecoles_preparatoires_et_des_lycees_secondaires', 'Inspecteur des collèges et lycées'), ('inspecteur_principal_des_ecoles_primaires', 'Inspecteur principal des écoles primaires'), ('inspecteur_principal_des_ecoles_preparatoires_et_des_lycees_secondaires', 'Inspecteur principal des collèges et lycées'), ('inspecteur_general_de_l_education', 'Inspecteur général de l’éducation')]),
    'guidance_counsellor': ('conseillers_en_information_et_en_orientation_scolaire_et_universitaire', 0, [('conseiller_en_information_et_en_orientation_scolaire_et_universitaire', 'Conseiller en orientation'), ('conseiller_principal_en_information_et_en_orientation_scolaire_et_universitaire', 'Conseiller principal en orientation'), ('conseiller_general_en_information_et_en_orientation_scolaire_et_universitaire', 'Conseiller général en orientation')]),
    'university_teacher': ('enseignants_chercheurs_universites', 0, [('assistant', 'Assistant'), ('maitre_assistant', 'Maître assistant'), ('maitre_de_conferences', 'Maître de conférences'), ('professeur_de_l_enseignement_superieur', 'Professeur de l’enseignement supérieur')]),
    'technologist': ('enseignants_technologues', 0, [('technologue', 'Technologue'), ('maitre_technologue', 'Maître technologue'), ('professeur_technologue', 'Professeur technologue')]),
    'doctor': (med, 0, [('medecin_de_la_sante_publique', 'Médecin de la santé publique'), ('medecin_principal_de_la_sante_publique', 'Médecin principal'), ('medecin_major_de_la_sante_publique', 'Médecin major')]),
    'specialist_doctor': (med, 0, [('medecin_specialiste_de_la_sante_publique', 'Médecin spécialiste'), ('medecin_specialiste_principal_de_la_sante_publique', 'Médecin spécialiste principal'), ('medecin_specialiste_major_de_la_sante_publique', 'Médecin spécialiste major')]),
    'university_doctor': (chu, 0, [('assistant_hospitalo_universitaire_en_medecine', 'Assistant hospitalo-universitaire'), ('maitre_de_conferences_agrege_hospitalo_universitaire_en_medecine', 'Maître de conférences agrégé'), ('professeur_hospitalo_universitaire_en_medecine', 'Professeur en médecine')]),
    'dentist': (dent, 0, [('medecin_dentiste_sante_publique', 'Médecin dentiste'), ('medecin_dentiste_principal_sante_publique', 'Médecin dentiste principal'), ('medecin_dentiste_major_sante_publique', 'Médecin dentiste major')]),
    'pharmacist': (phar, 0, [('pharmacien_de_la_sante_publique', 'Pharmacien'), ('pharmacien_principal_de_la_sante_publique', 'Pharmacien principal'), ('pharmacien_major_de_la_sante_publique', 'Pharmacien major'), ('pharmacien_biologiste_de_la_sante_publique', 'Pharmacien biologiste'), ('pharmacien_biologiste_principal_de_la_sante_publique', 'Pharmacien biologiste principal'), ('pharmacien_biologiste_major_de_la_sante_publique', 'Pharmacien biologiste major')]),
    'nurse': (inf, 0, [('infirmier_de_la_sante_publique', 'Infirmier'), ('infirmier_major_de_la_sante_publique', 'Infirmier major'), ('infirmier_major_principal_de_la_sante_publique', 'Infirmier major principal'), ('infirmier_general_de_la_sante_publique', 'Infirmier général')]),
    'health_assistant': (inf, 0, [('auxiliaire_de_la_sante_publique', 'Auxiliaire de la santé publique')]),
    'health_technician': (tec, 0, [('technicien_superieur_de_la_sante_publique', 'Technicien supérieur'), ('technicien_superieur_principal_de_la_sante_publique', 'Technicien supérieur principal'), ('technicien_superieur_major_de_la_sante_publique', 'Technicien supérieur major'), ('technicien_superieur_major_principal_de_la_sante_publique', 'Technicien supérieur major principal'), ('technicien_superieur_general_de_la_sante_publique', 'Technicien supérieur général')]),
    'psychologist': ('psychologues_administrations_publiques', 0, [('psychologue', 'Psychologue'), ('psychologue_principal', 'Psychologue principal'), ('psychologue_en_chef', 'Psychologue en chef'), ('psychologue_general', 'Psychologue général')]),
    'social_worker': (soc, 0, [('travailleur_social_adjoint', 'Travailleur social adjoint'), ('travailleur_social', 'Travailleur social'), ('travailleur_social_principal', 'Travailleur social principal'), ('travailleur_social_conseiller', 'Travailleur social conseiller'), ('travailleur_social_en_chef', 'Travailleur social en chef'), ('travailleur_social_general', 'Travailleur social général')]),
    'child_protection': ('delegues_protection_enfance', 0, [('delegue_adjoint_protection_enfance', 'Délégué adjoint'), ('delegue_protection_enfance_1er_grade', 'Délégué, 1er grade'), ('delegue_protection_enfance_2eme_grade', 'Délégué, 2e grade'), ('delegue_protection_enfance_3eme_grade', 'Délégué, 3e grade')]),
    'engineer': ('ingenieurs_des_administrations_publiques', 0, [('ingenieur_des_travaux', 'Ingénieur des travaux'), ('ingenieur_principal', 'Ingénieur principal'), ('ingenieur_en_chef', 'Ingénieur en chef'), ('ingenieur_general', 'Ingénieur général')]),
    'architect': ('architectes_de_l_administration', 0, [('architecte', 'Architecte'), ('architecte_principal', 'Architecte principal'), ('architecte_en_chef', 'Architecte en chef'), ('architecte_general', 'Architecte général')]),
    'technician': (adm, 0, [('agent_technique', 'Agent technique'), ('adjoint_technique', 'Adjoint technique'), ('technicien', 'Technicien'), ('technicien_principal', 'Technicien principal'), ('technicien_en_chef', 'Technicien en chef'), ('technicien_en_chef_principal', 'Technicien en chef principal'), ('technicien_general', 'Technicien général')]),
    'it': ('analystes_techniciens_informatique', 0, [('technicien_laboratoire_informatique', 'Technicien de laboratoire informatique'), ('programmeur', 'Programmeur'), ('analyste', 'Analyste'), ('analyste_central', 'Analyste central'), ('analyste_en_chef', 'Analyste en chef'), ('analyste_general', 'Analyste général')]),
    'court_clerk': (greffe, 0, [('huissier_juridictions', 'Huissier de tribunal'), ('greffier_adjoint_juridiction', 'Greffier adjoint'), ('greffier_juridiction', 'Greffier'), ('greffier_principal_juridiction', 'Greffier principal'), ('administrateur_greffe_juridiction', 'Administrateur du greffe'), ('administrateur_conseiller_greffe_juridiction', 'Administrateur conseiller du greffe'), ('administrateur_en_chef_greffe_juridiction', 'Administrateur en chef du greffe'), ('administrateur_general_greffe_juridiction', 'Administrateur général du greffe')]),
    'labour_inspector': ('inspection_du_travail_et_de_conciliation', 0, [('inspecteur_du_travail_et_de_conciliation', 'Inspecteur du travail'), ('inspecteur_central_du_travail_et_de_conciliation', 'Inspecteur central du travail'), ('inspecteur_en_chef_du_travail_et_de_conciliation', 'Inspecteur en chef du travail'), ('inspecteur_general_du_travail_et_de_conciliation', 'Inspecteur général du travail')]),
    'treasury_bailiff': ('huissiers_tresor', 0, [('huissier_tresor', 'Huissier du trésor'), ('huissier_principal_tresor', 'Huissier principal du trésor'), ('huissier_central_tresor', 'Huissier central du trésor'), ('huissier_en_chef_tresor', 'Huissier en chef du trésor'), ('huissier_general_tresor', 'Huissier général du trésor')]),
    'librarian': ('agents_bibliotheques_documentation', 0, [('agent_accueil_bibliotheques', 'Agent d’accueil'), ('commis_bibliotheques', 'Commis de bibliothèque'), ('aide_bibliothecaire_aide_documentaliste', 'Aide-bibliothécaire'), ('bibliothecaire_adjoint_documentaliste_adjoint', 'Bibliothécaire adjoint'), ('bibliothecaire_documentaliste', 'Bibliothécaire'), ('conservateur_bibliotheques', 'Conservateur'), ('conservateur_en_chef_bibliotheques', 'Conservateur en chef'), ('conservateur_general_bibliotheques', 'Conservateur général')]),
    'preacher': ('predicateurs_initiateurs_affaires_religieuses', 0, [('initiateur', 'Initiateur'), ('initiateur_application', 'Initiateur d’application'), ('initiateur_application_principal', 'Initiateur d’application principal'), ('predicateur', 'Prédicateur'), ('predicateur_principal', 'Prédicateur principal'), ('predicateur_principal_hors_classe', 'Prédicateur principal hors classe'), ('predicateur_principal_emerite', 'Prédicateur principal émérite')]),
}

def read(path):
    return yaml.load(path.read_text('utf8'), Loader=getattr(yaml, 'CSafeLoader', yaml.SafeLoader))

def steps(tree):
    """The latest value of each step, with its date."""
    found = {}
    for name, node in tree.items():
        if (step := re.fullmatch(r'echelon_(\d+)', str(name))) and node.get('values'):
            date = max(node['values'], key=str)
            found[int(step[1])] = (str(date), node['values'][date]['value'])
    return [found[step] for step in sorted(found)]

def rank(place, french):
    base = [value for _, value in steps(read(place / 'traitement_de_base.yaml'))]
    tree = read(place / 'indemnite_specifique_mensuelle.yaml')
    allowance = steps(tree)
    if {date for date, _ in allowance} != {'2025-01-01'} or len({value for _, value in allowance}) != 1 or not allowance[0][1]:
        sys.exit(f'{place}: no single allowance for 2025: {set(allowance)}')
    category = next(name for name, (first, step) in GRID.items() if base[-1] == first + 24 * step)
    first, step = GRID[category]
    if any((value - first) % step for value in base) or base != sorted(base):
        sys.exit(f'{place}: base pay out of the {category} grid')
    label = read(place / 'index.yaml').get('metadata', {}).get('label_ar') or tree['metadata']['label_ar']
    arabic = re.sub(r'\s*\(.*', '', re.sub(r'^.*?رتبة ', '', label, count=1)).replace('الطفولة من الصنف', 'الطفولة من الرتبة').strip()
    return {'fr': french, 'ar': arabic, 'category': category, 'base': [base[0], base[-1]], 'allowance': allowance[0][1]}

jobs = {}
for name, (corps, extra, ranks) in JOBS.items():
    jobs[name] = {'extra': extra, 'ranks': [rank(ROOT / (path if '/' in path else f'{corps}/{path}'), french) for path, french in ranks]}
Path(sys.argv[2]).write_text(json.dumps({'allowances_from': '2025-01-01', 'jobs': jobs}, ensure_ascii=False, indent=1) + '\n', 'utf8')
for name, job in jobs.items():
    for one in job['ranks']:
        print(name, one['category'], sum((one['base'][0], one['allowance'], job['extra'])), sum((one['base'][1], one['allowance'], job['extra'])), one['fr'], '|', one['ar'])
