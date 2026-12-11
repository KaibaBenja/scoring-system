use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};

use calamine::{open_workbook_auto_from_rs, Data, Reader};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Gender {
    Male,
    Female,
    Unspecified,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum GenderFilter {
    Any,
    Male,
    Female,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BeltDefinition {
    pub code: &'static str,
    pub label: &'static str,
    pub group: &'static str,
}

pub const ITF_BELTS: &[BeltDefinition] = &[
    BeltDefinition { code: "blanco", label: "Blanco (10° Gup)", group: "gup" },
    BeltDefinition { code: "punta_amarilla", label: "Punta Amarilla (9° Gup)", group: "gup" },
    BeltDefinition { code: "amarillo", label: "Amarillo (8° Gup)", group: "gup" },
    BeltDefinition { code: "punta_verde", label: "Punta Verde (7° Gup)", group: "gup" },
    BeltDefinition { code: "verde", label: "Verde (6° Gup)", group: "gup" },
    BeltDefinition { code: "punta_azul", label: "Punta Azul (5° Gup)", group: "gup" },
    BeltDefinition { code: "azul", label: "Azul (4° Gup)", group: "gup" },
    BeltDefinition { code: "punta_roja", label: "Punta Roja (3° Gup)", group: "gup" },
    BeltDefinition { code: "rojo", label: "Rojo (2° Gup)", group: "gup" },
    BeltDefinition { code: "punta_negra", label: "Punta Negra (1° Gup)", group: "gup" },
    BeltDefinition { code: "dan_1", label: "Negro I Dan (1° Dan)", group: "dan" },
    BeltDefinition { code: "dan_2", label: "Negro II Dan (2° Dan)", group: "dan" },
    BeltDefinition { code: "dan_3", label: "Negro III Dan (3° Dan)", group: "dan" },
    BeltDefinition { code: "dan_4_plus", label: "Negro IV Dan+", group: "dan" },
];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BracketCompetitor {
    pub id: String,
    pub name: String,
    pub age: Option<u32>,
    pub weight_kg: Option<f32>,
    pub belt_raw: String,
    pub belt_code: Option<String>,
    pub gender: Gender,
    pub dojang: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CategoryFilter {
    pub id: String,
    pub name: String,
    pub gender: GenderFilter,
    pub min_age: Option<u32>,
    pub max_age: Option<u32>,
    pub min_weight_kg: Option<f32>,
    pub max_weight_kg: Option<f32>,
    /// Lista de códigos de `ITF_BELTS`. Si está vacía, acepta cualquier cinturón.
    pub allowed_belts: Vec<String>,
    pub has_third_place_match: bool,
}

impl CategoryFilter {
    pub fn matches(&self, comp: &BracketCompetitor) -> bool {
        match self.gender {
            GenderFilter::Any => {}
            GenderFilter::Male => {
                if comp.gender != Gender::Male {
                    return false;
                }
            }
            GenderFilter::Female => {
                if comp.gender != Gender::Female {
                    return false;
                }
            }
        }

        if let Some(min_a) = self.min_age {
            match comp.age {
                Some(a) if a >= min_a => {}
                _ => return false,
            }
        }
        if let Some(max_a) = self.max_age {
            match comp.age {
                Some(a) if a <= max_a => {}
                _ => return false,
            }
        }

        if let Some(min_w) = self.min_weight_kg {
            match comp.weight_kg {
                Some(w) if w + 0.0001 >= min_w => {}
                _ => return false,
            }
        }
        if let Some(max_w) = self.max_weight_kg {
            match comp.weight_kg {
                Some(w) if w <= max_w + 0.0001 => {}
                _ => return false,
            }
        }

        if !self.allowed_belts.is_empty() {
            match comp.belt_code.as_deref() {
                Some(code) if self.allowed_belts.iter().any(|b| b == code) => {}
                _ => return false,
            }
        }

        true
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilterTemplate {
    pub id: String,
    pub name: String,
    pub description: String,
    pub filters: Vec<CategoryFilter>,
    pub updated_at_ms: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum BracketMatchStatus {
    Pending,
    Ready,
    Completed,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BracketMatch {
    pub id: String,
    pub round_index: usize,
    pub match_index: usize,
    pub blue: Option<BracketCompetitor>,
    pub red: Option<BracketCompetitor>,
    pub winner_id: Option<String>,
    pub is_bye: bool,
    pub is_manual_advance: bool,
    pub is_third_place: bool,
    pub status: BracketMatchStatus,
    pub score_summary: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Bracket {
    pub id: String,
    pub name: String,
    pub category_summary: String,
    pub gender: GenderFilter,
    pub min_age: Option<u32>,
    pub max_age: Option<u32>,
    pub min_weight_kg: Option<f32>,
    pub max_weight_kg: Option<f32>,
    pub allowed_belts: Vec<String>,
    pub has_third_place_match: bool,
    pub competitors: Vec<BracketCompetitor>,
    pub total_rounds: usize,
    pub matches: Vec<BracketMatch>,
    pub third_place_match: Option<BracketMatch>,
    pub champion_id: Option<String>,
    pub locked: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tournament {
    pub id: String,
    pub name: String,
    pub created_at_ms: u64,
    pub updated_at_ms: u64,
    pub brackets: Vec<Bracket>,
    pub unassigned_competitors: Vec<BracketCompetitor>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ParsedImportResult {
    pub file_name: String,
    pub competitors: Vec<BracketCompetitor>,
    pub warnings: Vec<String>,
    pub detected_columns: Vec<String>,
}

/// Elimina tildes/diacríticos comunes del español y pasa a minúsculas.
fn fold_spanish(input: &str) -> String {
    input
        .trim()
        .to_lowercase()
        .chars()
        .map(|c| match c {
            'á' | 'à' | 'ä' | 'â' => 'a',
            'é' | 'è' | 'ë' | 'ê' => 'e',
            'í' | 'ì' | 'ï' | 'î' => 'i',
            'ó' | 'ò' | 'ö' | 'ô' => 'o',
            'ú' | 'ù' | 'ü' | 'û' => 'u',
            'ñ' => 'n',
            _ => c,
        })
        .collect()
}

pub fn normalize_gender(raw: &str) -> Gender {
    let f = fold_spanish(raw);
    if f.is_empty() {
        return Gender::Unspecified;
    }
    if f == "m"
        || f.starts_with("masc")
        || f.starts_with("hombre")
        || f.starts_with("varon")
        || f == "male"
        || f == "caballero"
    {
        Gender::Male
    } else if f == "f"
        || f.starts_with("fem")
        || f.starts_with("mujer")
        || f.starts_with("dama")
        || f == "female"
    {
        Gender::Female
    } else {
        Gender::Unspecified
    }
}

pub fn normalize_belt(raw: &str) -> Option<String> {
    let f = fold_spanish(raw);
    if f.is_empty() {
        return None;
    }

    // Puntas primero (para no confundir "punta amarilla" con "amarillo" o "blanco")
    if f.contains("punta amarill") || f.contains("9 gup") || f.contains("9° gup") || f == "9gup" {
        return Some("punta_amarilla".into());
    }
    if f.contains("punta verd") || f.contains("7 gup") || f.contains("7° gup") || f == "7gup" {
        return Some("punta_verde".into());
    }
    if f.contains("punta azul") || f.contains("5 gup") || f.contains("5° gup") || f == "5gup" {
        return Some("punta_azul".into());
    }
    if f.contains("punta roj") || f.contains("3 gup") || f.contains("3° gup") || f == "3gup" {
        return Some("punta_roja".into());
    }
    if f.contains("punta negr") || f.contains("1 gup") || f.contains("1° gup") || f == "1gup" {
        return Some("punta_negra".into());
    }

    // Danes (negros)
    let is_dan = f.contains("dan") || f.contains("negr");
    if is_dan {
        if f.contains("iv") || f.contains("4") || f.contains("5") || f.contains("6") || f.contains("v ") || f.ends_with(" v") || f.contains("vi") {
            return Some("dan_4_plus".into());
        }
        if f.contains("iii") || f.contains("3") {
            return Some("dan_3".into());
        }
        if f.contains("ii") || f.contains("2") {
            return Some("dan_2".into());
        }
        return Some("dan_1".into());
    }

    // Colores lisos y Gups pares
    if f.contains("blanc") || f.contains("10 gup") || f.contains("10° gup") || f == "10gup" {
        return Some("blanco".into());
    }
    if f.contains("amarill") || f.contains("8 gup") || f.contains("8° gup") || f == "8gup" {
        return Some("amarillo".into());
    }
    if f.contains("verd") || f.contains("6 gup") || f.contains("6° gup") || f == "6gup" {
        return Some("verde".into());
    }
    if f.contains("azul") || f.contains("4 gup") || f.contains("4° gup") || f == "4gup" {
        return Some("azul".into());
    }
    if f.contains("roj") || f.contains("2 gup") || f.contains("2° gup") || f == "2gup" {
        return Some("rojo".into());
    }

    None
}

fn parse_optional_u32(raw: &str) -> Option<u32> {
    let cleaned: String = raw
        .chars()
        .take_while(|c| !c.is_alphabetic())
        .filter(|c| c.is_ascii_digit())
        .collect();
    if cleaned.is_empty() {
        return None;
    }
    cleaned.parse::<u32>().ok()
}

fn parse_optional_weight(raw: &str) -> Option<f32> {
    let normalized = raw.trim().replace(',', ".");
    let mut num = String::new();
    let mut dot_seen = false;
    for ch in normalized.chars() {
        if ch.is_ascii_digit() {
            num.push(ch);
        } else if ch == '.' && !dot_seen {
            dot_seen = true;
            num.push(ch);
        } else if !num.is_empty() {
            break;
        }
    }
    if num.is_empty() {
        return None;
    }
    num.parse::<f32>().ok()
}

fn cell_to_string(cell: &Data) -> String {
    match cell {
        Data::Empty => String::new(),
        Data::String(s) => s.trim().to_string(),
        Data::Float(f) => {
            if (f.fract()).abs() < 1e-6 {
                format!("{}", *f as i64)
            } else {
                format!("{f:.1}")
            }
        }
        Data::Int(i) => i.to_string(),
        Data::Bool(b) => b.to_string(),
        Data::DateTime(dt) => dt.to_string(),
        Data::DateTimeIso(s) | Data::DurationIso(s) => s.clone(),
        Data::Error(_) => String::new(),
    }
}

fn split_csv_line(line: &str, delim: char) -> Vec<String> {
    let mut fields = Vec::new();
    let mut cur = String::new();
    let mut in_quotes = false;
    let mut chars = line.chars().peekable();

    while let Some(c) = chars.next() {
        if in_quotes {
            if c == '"' {
                if chars.peek() == Some(&'"') {
                    chars.next();
                    cur.push('"');
                } else {
                    in_quotes = false;
                }
            } else {
                cur.push(c);
            }
        } else if c == '"' {
            in_quotes = true;
        } else if c == delim {
            fields.push(cur.trim().to_string());
            cur.clear();
        } else {
            cur.push(c);
        }
    }
    fields.push(cur.trim().to_string());
    fields
}

fn parse_csv_rows(bytes: &[u8]) -> Result<Vec<Vec<String>>, String> {
    let text = String::from_utf8(bytes.to_vec())
        .or_else(|_| Ok::<String, String>(bytes.iter().map(|&b| b as char).collect()))?;
    let trimmed = text.trim_start_matches('\u{FEFF}');
    let lines: Vec<&str> = trimmed
        .lines()
        .map(|l| l.trim_end_matches('\r'))
        .filter(|l| !l.trim().is_empty())
        .collect();
    if lines.is_empty() {
        return Err("El archivo CSV está vacío.".into());
    }

    let header = lines[0];
    let semicolons = header.matches(';').count();
    let commas = header.matches(',').count();
    let delim = if semicolons >= commas && semicolons > 0 {
        ';'
    } else {
        ','
    };

    Ok(lines.into_iter().map(|l| split_csv_line(l, delim)).collect())
}

fn parse_excel_rows(bytes: &[u8]) -> Result<Vec<Vec<String>>, String> {
    let cursor = Cursor::new(bytes);
    let mut workbook = open_workbook_auto_from_rs(cursor)
        .map_err(|e| format!("No se pudo leer el archivo Excel: {e}"))?;

    let sheet_names = workbook.sheet_names().to_vec();
    let first_sheet = sheet_names
        .first()
        .ok_or_else(|| "El archivo Excel no contiene hojas.".to_string())?;

    let range = workbook
        .worksheet_range(first_sheet)
        .map_err(|e| format!("No se pudo leer la hoja '{first_sheet}': {e}"))?;

    let mut rows = Vec::new();
    for row in range.rows() {
        let vals: Vec<String> = row.iter().map(cell_to_string).collect();
        if vals.iter().any(|v| !v.is_empty()) {
            rows.push(vals);
        }
    }
    if rows.is_empty() {
        return Err("La primera hoja del Excel está vacía.".into());
    }
    Ok(rows)
}

#[derive(Default)]
struct ColumnMap {
    name: Option<usize>,
    last_name: Option<usize>,
    age: Option<usize>,
    weight: Option<usize>,
    belt: Option<usize>,
    gender: Option<usize>,
    dojang: Option<usize>,
}

fn detect_columns(header: &[String]) -> (ColumnMap, Vec<String>) {
    let mut map = ColumnMap::default();
    let mut detected = Vec::new();

    for (idx, col) in header.iter().enumerate() {
        let h = fold_spanish(col);
        if map.name.is_none()
            && (h.contains("nombre") || h.contains("competidor") || h.contains("atleta") || h == "name")
        {
            map.name = Some(idx);
            detected.push(format!("Nombre ← '{col}'"));
        } else if map.last_name.is_none() && (h == "apellido" || h == "apellidos") {
            map.last_name = Some(idx);
            detected.push(format!("Apellido ← '{col}'"));
        } else if map.age.is_none() && (h.contains("edad") || h == "age" || h.contains("anos")) {
            map.age = Some(idx);
            detected.push(format!("Edad ← '{col}'"));
        } else if map.weight.is_none() && (h.contains("peso") || h == "kg" || h.contains("weight")) {
            map.weight = Some(idx);
            detected.push(format!("Peso ← '{col}'"));
        } else if map.belt.is_none()
            && (h.contains("cintur") || h.contains("gradua") || h.contains("gup") || h.contains("dan") || h == "belt")
        {
            map.belt = Some(idx);
            detected.push(format!("Cinturón ← '{col}'"));
        } else if map.gender.is_none()
            && (h.contains("sexo") || h.contains("gener") || h == "gender")
        {
            map.gender = Some(idx);
            detected.push(format!("Sexo ← '{col}'"));
        } else if map.dojang.is_none()
            && (h.contains("escuela")
                || h.contains("dojang")
                || h.contains("academ")
                || h.contains("club")
                || h.contains("instit"))
        {
            map.dojang = Some(idx);
            detected.push(format!("Escuela/Dojang ← '{col}'"));
        }
    }

    (map, detected)
}

pub fn parse_competitors_file(file_name: &str, bytes: &[u8]) -> Result<ParsedImportResult, String> {
    let lower = file_name.to_lowercase();
    let rows = if lower.ends_with(".csv") || lower.ends_with(".txt") {
        parse_csv_rows(bytes)?
    } else {
        parse_excel_rows(bytes)?
    };

    if rows.len() < 2 {
        return Err("El archivo necesita una fila de encabezados y al menos un competidor.".into());
    }

    let (cols, detected_columns) = detect_columns(&rows[0]);
    if cols.name.is_none() {
        return Err(
            "No se encontró la columna de Nombre/Competidor en la primera fila del archivo."
                .into(),
        );
    }

    let mut competitors = Vec::new();
    let mut warnings = Vec::new();

    for (row_idx, row) in rows.iter().skip(1).enumerate() {
        let excel_row_num = row_idx + 2;
        let get = |opt: Option<usize>| -> String {
            opt.and_then(|i| row.get(i))
                .map(|s| s.trim().to_string())
                .unwrap_or_default()
        };

        let first = get(cols.name);
        let last = get(cols.last_name);
        let full_name = if !last.is_empty() && !first.is_empty() {
            format!("{first} {last}")
        } else if !first.is_empty() {
            first
        } else {
            last
        };

        if full_name.is_empty() {
            continue;
        }

        let age_raw = get(cols.age);
        let age = parse_optional_u32(&age_raw);
        if !age_raw.is_empty() && age.is_none() {
            warnings.push(format!(
                "Fila {excel_row_num} ({full_name}): edad '{age_raw}' no reconocida."
            ));
        }

        let weight_raw = get(cols.weight);
        let weight_kg = parse_optional_weight(&weight_raw);
        if !weight_raw.is_empty() && weight_kg.is_none() {
            warnings.push(format!(
                "Fila {excel_row_num} ({full_name}): peso '{weight_raw}' no reconocido."
            ));
        }

        let belt_raw = get(cols.belt);
        let belt_code = normalize_belt(&belt_raw);
        if !belt_raw.is_empty() && belt_code.is_none() {
            warnings.push(format!(
                "Fila {excel_row_num} ({full_name}): cinturón '{belt_raw}' no reconocido."
            ));
        }

        let gender = normalize_gender(&get(cols.gender));
        let dojang = get(cols.dojang);

        competitors.push(BracketCompetitor {
            id: format!("comp-{excel_row_num}-{}", competitors.len() + 1),
            name: full_name,
            age,
            weight_kg,
            belt_raw,
            belt_code,
            gender,
            dojang,
        });
    }

    if competitors.is_empty() {
        return Err("No se encontraron competidores válidos en el archivo.".into());
    }

    Ok(ParsedImportResult {
        file_name: file_name.to_string(),
        competitors,
        warnings,
        detected_columns,
    })
}

/// Generador pseudoaleatorio liviano sin dependencias externas (Xorshift64).
fn next_u64(state: &mut u64) -> u64 {
    let mut x = *state;
    if x == 0 {
        x = 0x9E37_79B9_7F4A_7C15;
    }
    x ^= x << 13;
    x ^= x >> 7;
    x ^= x << 17;
    *state = x;
    x
}

fn shuffle_competitors(list: &mut [BracketCompetitor], mut seed: u64) {
    let n = list.len();
    for i in (1..n).rev() {
        let j = (next_u64(&mut seed) as usize) % (i + 1);
        list.swap(i, j);
    }
}

/// Calcula qué índices de partidos de 1.ª ronda recibirán BYE para repartirlos equitativamente
/// entre la mitad superior e inferior del cuadro.
fn balanced_bye_match_indices(round1_matches: usize, bye_count: usize) -> Vec<usize> {
    if bye_count == 0 || round1_matches == 0 {
        return Vec::new();
    }
    // Orden estándar intercalado: extremos, mitades, cuartos...
    let mut order = Vec::with_capacity(round1_matches);
    let mut step = round1_matches;
    while order.len() < round1_matches {
        let mut idx = 0;
        while idx < round1_matches && order.len() < round1_matches {
            if !order.contains(&idx) {
                order.push(idx);
            }
            if step > 1 {
                let mirror = round1_matches - 1 - idx;
                if !order.contains(&mirror) && order.len() < round1_matches {
                    order.push(mirror);
                }
            }
            idx += step.max(1);
        }
        if step <= 1 {
            for i in 0..round1_matches {
                if !order.contains(&i) {
                    order.push(i);
                }
            }
            break;
        }
        step /= 2;
    }
    order.truncate(bye_count);
    order
}

fn same_dojang(a: &BracketCompetitor, b: &BracketCompetitor) -> bool {
    let da = fold_spanish(&a.dojang);
    let db = fold_spanish(&b.dojang);
    !da.is_empty() && da == db
}

/// Intenta eliminar cruces de primera ronda entre compañeros del mismo Dojang intercambiando pares.
fn separate_dojang_first_round(pairs: &mut [(Option<BracketCompetitor>, Option<BracketCompetitor>)]) {
    let m = pairs.len();
    for i in 0..m {
        let clash = match (&pairs[i].0, &pairs[i].1) {
            (Some(a), Some(b)) => same_dojang(a, b),
            _ => false,
        };
        if !clash {
            continue;
        }

        // Buscar otro partido j cuyo intercambio elimine el choque sin crear uno nuevo
        let mut swapped = false;
        for j in 0..m {
            if i == j {
                continue;
            }
            // Probar cambiar pairs[i].1 con pairs[j].1 (si existe) o pairs[j].0
            let can_swap_j1 = match (&pairs[i].0, &pairs[i].1, &pairs[j].0, &pairs[j].1) {
                (Some(ai), Some(bi), Some(aj), Some(bj)) => {
                    !same_dojang(ai, bj) && !same_dojang(aj, bi)
                }
                _ => false,
            };
            if can_swap_j1 {
                let tmp = pairs[i].1.take();
                pairs[i].1 = pairs[j].1.take();
                pairs[j].1 = tmp;
                swapped = true;
                break;
            }

            let can_swap_j0 = match (&pairs[i].0, &pairs[i].1, &pairs[j].0, &pairs[j].1) {
                (Some(ai), Some(bi), Some(aj), None) => !same_dojang(ai, aj) && !same_dojang(bi, aj),
                (Some(ai), Some(bi), Some(aj), Some(bj)) => {
                    !same_dojang(ai, aj) && !same_dojang(bi, bj)
                }
                _ => false,
            };
            if can_swap_j0 {
                let tmp = pairs[i].1.take();
                pairs[i].1 = pairs[j].0.take();
                pairs[j].0 = tmp;
                swapped = true;
                break;
            }
        }
        let _ = swapped;
    }
}

pub fn summarize_filter(filter: &CategoryFilter) -> String {
    let mut parts = Vec::new();
    match filter.gender {
        GenderFilter::Male => parts.push("Masculino".to_string()),
        GenderFilter::Female => parts.push("Femenino".to_string()),
        GenderFilter::Any => {}
    }

    match (filter.min_age, filter.max_age) {
        (Some(min), Some(max)) => parts.push(format!("{min} a {max} años")),
        (Some(min), None) => parts.push(format!("{min}+ años")),
        (None, Some(max)) => parts.push(format!("hasta {max} años")),
        (None, None) => {}
    }

    match (filter.min_weight_kg, filter.max_weight_kg) {
        (Some(min), Some(max)) => parts.push(format!("{min:.0} a {max:.0} kg")),
        (Some(min), None) => parts.push(format!("+{min:.0} kg")),
        (None, Some(max)) => parts.push(format!("hasta {max:.0} kg")),
        (None, None) => {}
    }

    if !filter.allowed_belts.is_empty() {
        let labels: Vec<&str> = filter
            .allowed_belts
            .iter()
            .filter_map(|c| ITF_BELTS.iter().find(|b| b.code == c).map(|b| b.label))
            .collect();
        if labels.len() <= 2 {
            parts.push(labels.join(" / "));
        } else {
            parts.push(format!("{} cinturones", labels.len()));
        }
    }

    if parts.is_empty() {
        "Categoría abierta".to_string()
    } else {
        parts.join(" · ")
    }
}

pub fn build_bracket(
    bracket_id: String,
    filter: &CategoryFilter,
    mut competitors: Vec<BracketCompetitor>,
    shuffle_seed: Option<u64>,
) -> Bracket {
    if let Some(seed) = shuffle_seed {
        shuffle_competitors(&mut competitors, seed);
    }

    let count = competitors.len();
    let category_summary = summarize_filter(filter);

    if count == 0 {
        return Bracket {
            id: bracket_id,
            name: filter.name.clone(),
            category_summary,
            gender: filter.gender,
            min_age: filter.min_age,
            max_age: filter.max_age,
            min_weight_kg: filter.min_weight_kg,
            max_weight_kg: filter.max_weight_kg,
            allowed_belts: filter.allowed_belts.clone(),
            has_third_place_match: filter.has_third_place_match,
            competitors,
            total_rounds: 0,
            matches: Vec::new(),
            third_place_match: None,
            champion_id: None,
            locked: false,
        };
    }

    if count == 1 {
        let champ = competitors[0].id.clone();
        return Bracket {
            id: bracket_id,
            name: filter.name.clone(),
            category_summary,
            gender: filter.gender,
            min_age: filter.min_age,
            max_age: filter.max_age,
            min_weight_kg: filter.min_weight_kg,
            max_weight_kg: filter.max_weight_kg,
            allowed_belts: filter.allowed_belts.clone(),
            has_third_place_match: filter.has_third_place_match,
            competitors,
            total_rounds: 1,
            matches: Vec::new(),
            third_place_match: None,
            champion_id: Some(champ),
            locked: false,
        };
    }

    let size = count.next_power_of_two();
    let total_rounds = size.trailing_zeros() as usize;
    let round1_matches = size / 2;
    let bye_count = size - count;
    let bye_indices = balanced_bye_match_indices(round1_matches, bye_count);

    // Armar pares de 1.ª ronda: primero 1 competidor por partido, luego los segundos donde NO hay BYE
    let mut pairs: Vec<(Option<BracketCompetitor>, Option<BracketCompetitor>)> =
        vec![(None, None); round1_matches];
    let mut iter = competitors.clone().into_iter();

    for pair in &mut pairs {
        pair.0 = iter.next();
    }
    for (idx, pair) in pairs.iter_mut().enumerate() {
        if !bye_indices.contains(&idx) {
            pair.1 = iter.next();
        }
    }

    // Separar compañeros del mismo Dojang en 1.ª ronda si se realizó sorteo
    if shuffle_seed.is_some() {
        separate_dojang_first_round(&mut pairs);
    }

    // Construir todos los cruces de todas las rondas
    let mut matches: Vec<BracketMatch> = Vec::new();
    for r in 0..total_rounds {
        let count_in_round = size >> (r + 1);
        for m in 0..count_in_round {
            let (blue, red) = if r == 0 {
                (pairs[m].0.clone(), pairs[m].1.clone())
            } else {
                (None, None)
            };

            let is_bye = r == 0 && (blue.is_some() ^ red.is_some());
            let (winner_id, status) = if is_bye {
                let w = blue.as_ref().or(red.as_ref()).map(|c| c.id.clone());
                (w, BracketMatchStatus::Completed)
            } else if blue.is_some() && red.is_some() {
                (None, BracketMatchStatus::Ready)
            } else {
                (None, BracketMatchStatus::Pending)
            };

            matches.push(BracketMatch {
                id: format!("{bracket_id}-r{}-m{}", r + 1, m + 1),
                round_index: r,
                match_index: m,
                blue,
                red,
                winner_id,
                is_bye,
                is_manual_advance: false,
                is_third_place: false,
                status,
                score_summary: if is_bye { Some("BYE".into()) } else { None },
            });
        }
    }

    // Propagar automáticamente ganadores de BYE hacia la Ronda 2
    if total_rounds >= 2 {
        let round1_winners: Vec<(usize, BracketCompetitor)> = matches
            .iter()
            .filter(|m| m.round_index == 0 && m.is_bye)
            .filter_map(|m| {
                let comp = m.blue.clone().or_else(|| m.red.clone())?;
                Some((m.match_index, comp))
            })
            .collect();

        for (m_idx, comp) in round1_winners {
            let target_match_idx = m_idx / 2;
            let is_blue_slot = m_idx % 2 == 0;
            if let Some(next_match) = matches
                .iter_mut()
                .find(|m| m.round_index == 1 && m.match_index == target_match_idx)
            {
                if is_blue_slot {
                    next_match.blue = Some(comp);
                } else {
                    next_match.red = Some(comp);
                }
                if next_match.blue.is_some() && next_match.red.is_some() {
                    next_match.status = BracketMatchStatus::Ready;
                }
            }
        }
    }

    let third_place_match = if filter.has_third_place_match && size >= 4 {
        Some(BracketMatch {
            id: format!("{bracket_id}-third-place"),
            round_index: total_rounds - 1,
            match_index: 1,
            blue: None,
            red: None,
            winner_id: None,
            is_bye: false,
            is_manual_advance: false,
            is_third_place: true,
            status: BracketMatchStatus::Pending,
            score_summary: None,
        })
    } else {
        None
    };

    Bracket {
        id: bracket_id,
        name: filter.name.clone(),
        category_summary,
        gender: filter.gender,
        min_age: filter.min_age,
        max_age: filter.max_age,
        min_weight_kg: filter.min_weight_kg,
        max_weight_kg: filter.max_weight_kg,
        allowed_belts: filter.allowed_belts.clone(),
        has_third_place_match: filter.has_third_place_match,
        competitors,
        total_rounds,
        matches,
        third_place_match,
        champion_id: None,
        locked: false,
    }
}

impl Bracket {
    pub fn as_filter(&self) -> CategoryFilter {
        CategoryFilter {
            id: self.id.clone(),
            name: self.name.clone(),
            gender: self.gender,
            min_age: self.min_age,
            max_age: self.max_age,
            min_weight_kg: self.min_weight_kg,
            max_weight_kg: self.max_weight_kg,
            allowed_belts: self.allowed_belts.clone(),
            has_third_place_match: self.has_third_place_match,
        }
    }

    pub fn ensure_editable(&self) -> Result<(), String> {
        if self.locked {
            return Err(
                "Esta llave ya tiene combates iniciados o finalizados y no se puede reorganizar."
                    .into(),
            );
        }
        Ok(())
    }

    pub fn rebuild(&mut self, shuffle_seed: Option<u64>) -> Result<(), String> {
        self.ensure_editable()?;
        let filter = self.as_filter();
        let rebuilt = build_bracket(
            self.id.clone(),
            &filter,
            self.competitors.clone(),
            shuffle_seed,
        );
        *self = rebuilt;
        Ok(())
    }

    /// Intercambia la posición de dos competidores en la 1.ª ronda conservando el resto
    /// de los cruces y re-propagando automáticamente cualquier BYE hacia la 2.ª ronda.
    pub fn swap_competitors(&mut self, comp_a_id: &str, comp_b_id: &str) -> Result<(), String> {
        self.ensure_editable()?;
        if comp_a_id == comp_b_id {
            return Ok(());
        }

        let pos_a = self.competitors.iter().position(|c| c.id == comp_a_id);
        let pos_b = self.competitors.iter().position(|c| c.id == comp_b_id);
        let (ia, ib) = match (pos_a, pos_b) {
            (Some(a), Some(b)) => (a, b),
            _ => return Err("No se encontraron ambos competidores dentro de la llave.".into()),
        };
        let comp_a = self.competitors[ia].clone();
        let comp_b = self.competitors[ib].clone();
        self.competitors.swap(ia, ib);

        // Actualizar sus posiciones exactas en los partidos de 1.ª ronda
        for m in self.matches.iter_mut().filter(|m| m.round_index == 0) {
            if m.blue.as_ref().map(|c| c.id.as_str()) == Some(comp_a_id) {
                m.blue = Some(comp_b.clone());
            } else if m.blue.as_ref().map(|c| c.id.as_str()) == Some(comp_b_id) {
                m.blue = Some(comp_a.clone());
            }

            if m.red.as_ref().map(|c| c.id.as_str()) == Some(comp_a_id) {
                m.red = Some(comp_b.clone());
            } else if m.red.as_ref().map(|c| c.id.as_str()) == Some(comp_b_id) {
                m.red = Some(comp_a.clone());
            }

            if m.is_bye {
                m.winner_id = m.blue.as_ref().or(m.red.as_ref()).map(|c| c.id.clone());
                m.status = BracketMatchStatus::Completed;
            }
        }

        // Limpiar rondas >= 1 y re-propagar los BYEs de 1.ª ronda
        for m in self.matches.iter_mut().filter(|m| m.round_index >= 1) {
            m.blue = None;
            m.red = None;
            m.winner_id = None;
            m.status = BracketMatchStatus::Pending;
            m.score_summary = None;
        }

        if self.total_rounds >= 2 {
            let round1_winners: Vec<(usize, BracketCompetitor)> = self
                .matches
                .iter()
                .filter(|m| m.round_index == 0 && m.is_bye)
                .filter_map(|m| {
                    let comp = m.blue.clone().or_else(|| m.red.clone())?;
                    Some((m.match_index, comp))
                })
                .collect();

            for (m_idx, comp) in round1_winners {
                let target_match_idx = m_idx / 2;
                let is_blue_slot = m_idx % 2 == 0;
                if let Some(next_match) = self
                    .matches
                    .iter_mut()
                    .find(|m| m.round_index == 1 && m.match_index == target_match_idx)
                {
                    if is_blue_slot {
                        next_match.blue = Some(comp);
                    } else {
                        next_match.red = Some(comp);
                    }
                    if next_match.blue.is_some() && next_match.red.is_some() {
                        next_match.status = BracketMatchStatus::Ready;
                    }
                }
            }
        }

        Ok(())
    }

    pub fn round_title(&self, round_index: usize, is_third_place: bool) -> String {
        if is_third_place {
            return "3.º Puesto".to_string();
        }
        let remaining = self.total_rounds.saturating_sub(round_index);
        match remaining {
            1 => "Final".to_string(),
            2 => "Semifinales".to_string(),
            3 => "Cuartos de Final".to_string(),
            4 => "Octavos de Final".to_string(),
            _ => format!("Ronda {}", round_index + 1),
        }
    }

    pub fn find_match(&self, match_id: &str) -> Option<&BracketMatch> {
        if let Some(m) = self.matches.iter().find(|m| m.id == match_id) {
            return Some(m);
        }
        self.third_place_match
            .as_ref()
            .filter(|m| m.id == match_id)
    }

    /// Registra el resultado de un cruce (desde Mesa de Control o por avance manual W.O.),
    /// bloquea la reorganización de la llave, avanza al ganador a la siguiente ronda y,
    /// si es semifinal con pelea por 3.º puesto activa, envía al perdedor al cruce por el bronce.
    pub fn record_match_result(
        &mut self,
        match_id: &str,
        winner_id: &str,
        score_summary: String,
        is_manual_advance: bool,
    ) -> Result<(), String> {
        // Caso especial: Pelea por 3.º puesto
        if let Some(tp) = self.third_place_match.as_mut() {
            if tp.id == match_id {
                let (blue, red) = match (&tp.blue, &tp.red) {
                    (Some(b), Some(r)) => (b.clone(), r.clone()),
                    _ => {
                        return Err(
                            "El cruce por 3.º puesto todavía no tiene ambos competidores."
                                .to_string(),
                        )
                    }
                };
                if blue.id != winner_id && red.id != winner_id {
                    return Err("El ganador indicado no pertenece a este cruce.".to_string());
                }
                tp.winner_id = Some(winner_id.to_string());
                tp.status = BracketMatchStatus::Completed;
                tp.is_manual_advance = is_manual_advance;
                tp.score_summary = Some(score_summary);
                self.locked = true;
                return Ok(());
            }
        }

        let pos = self
            .matches
            .iter()
            .position(|m| m.id == match_id)
            .ok_or_else(|| "Cruce no encontrado dentro de la llave.".to_string())?;

        let (round_index, match_index, winner_comp, loser_comp) = {
            let m = &mut self.matches[pos];
            if m.is_bye {
                return Err("No se puede modificar un cruce de pase libre (BYE).".to_string());
            }
            let (blue, red) = match (&m.blue, &m.red) {
                (Some(b), Some(r)) => (b.clone(), r.clone()),
                _ => {
                    return Err(
                        "Este cruce todavía no tiene ambos competidores definidos.".to_string()
                    )
                }
            };
            let (winner_comp, loser_comp) = if blue.id == winner_id {
                (blue, red)
            } else if red.id == winner_id {
                (red, blue)
            } else {
                return Err("El ganador indicado no corresponde a este cruce.".to_string());
            };

            m.winner_id = Some(winner_comp.id.clone());
            m.status = BracketMatchStatus::Completed;
            m.is_manual_advance = is_manual_advance;
            m.score_summary = Some(score_summary);

            (m.round_index, m.match_index, winner_comp, loser_comp)
        };

        self.locked = true;

        // Si es la Final: definir campeón
        if round_index + 1 >= self.total_rounds {
            self.champion_id = Some(winner_comp.id);
            return Ok(());
        }

        // Propagar ganador a la siguiente ronda
        let next_round = round_index + 1;
        let next_match_idx = match_index / 2;
        let is_blue_slot = match_index % 2 == 0;

        if let Some(next_match) = self
            .matches
            .iter_mut()
            .find(|m| m.round_index == next_round && m.match_index == next_match_idx)
        {
            if is_blue_slot {
                next_match.blue = Some(winner_comp);
            } else {
                next_match.red = Some(winner_comp);
            }
            if next_match.blue.is_some()
                && next_match.red.is_some()
                && next_match.status == BracketMatchStatus::Pending
            {
                next_match.status = BracketMatchStatus::Ready;
            }
        }

        // Si es Semifinal y hay pelea por 3.º puesto: enviar perdedor al cruce de bronce
        if self.total_rounds >= 2 && round_index == self.total_rounds - 2 {
            if let Some(tp) = self.third_place_match.as_mut() {
                if match_index == 0 {
                    tp.blue = Some(loser_comp);
                } else {
                    tp.red = Some(loser_comp);
                }
                if tp.blue.is_some()
                    && tp.red.is_some()
                    && tp.status == BracketMatchStatus::Pending
                {
                    tp.status = BracketMatchStatus::Ready;
                }
            }
        }

        Ok(())
    }
}

pub fn create_empty_tournament(id: String, name: String, now_ms: u64) -> Result<Tournament, String> {
    if name.trim().is_empty() {
        return Err("Ingresá un nombre para el torneo.".into());
    }
    Ok(Tournament {
        id,
        name: name.trim().to_string(),
        created_at_ms: now_ms,
        updated_at_ms: now_ms,
        brackets: Vec::new(),
        unassigned_competitors: Vec::new(),
    })
}

pub fn move_competitor_in_tournament(
    tournament: &mut Tournament,
    competitor_id: &str,
    source_bracket_id: Option<&str>,
    target_bracket_id: Option<&str>,
    now_ms: u64,
) -> Result<(), String> {
    if source_bracket_id == target_bracket_id {
        return Ok(());
    }

    // Validar que origen y destino sean editables antes de mutar
    if let Some(src_id) = source_bracket_id {
        let src = tournament
            .brackets
            .iter()
            .find(|b| b.id == src_id)
            .ok_or_else(|| "Llave de origen no encontrada.".to_string())?;
        src.ensure_editable()?;
    }
    if let Some(dst_id) = target_bracket_id {
        let dst = tournament
            .brackets
            .iter()
            .find(|b| b.id == dst_id)
            .ok_or_else(|| "Llave de destino no encontrada.".to_string())?;
        dst.ensure_editable()?;
    }

    // Extraer el competidor del origen
    let moved_comp = if let Some(src_id) = source_bracket_id {
        let src = tournament
            .brackets
            .iter_mut()
            .find(|b| b.id == src_id)
            .ok_or_else(|| "Llave de origen no encontrada.".to_string())?;
        let idx = src
            .competitors
            .iter()
            .position(|c| c.id == competitor_id)
            .ok_or_else(|| "Competidor no encontrado en la llave de origen.".to_string())?;
        let comp = src.competitors.remove(idx);
        src.rebuild(None)?;
        comp
    } else {
        let idx = tournament
            .unassigned_competitors
            .iter()
            .position(|c| c.id == competitor_id)
            .ok_or_else(|| "Competidor no encontrado en sin asignar.".to_string())?;
        tournament.unassigned_competitors.remove(idx)
    };

    // Insertar en destino
    if let Some(dst_id) = target_bracket_id {
        let dst = tournament
            .brackets
            .iter_mut()
            .find(|b| b.id == dst_id)
            .ok_or_else(|| "Llave de destino no encontrada.".to_string())?;
        dst.competitors.push(moved_comp);
        dst.rebuild(None)?;
    } else {
        tournament.unassigned_competitors.push(moved_comp);
    }

    tournament.updated_at_ms = now_ms;
    Ok(())
}

pub fn generate_tournament_from_filters(
    tournament_id: String,
    tournament_name: String,
    competitors: Vec<BracketCompetitor>,
    filters: &[CategoryFilter],
    now_ms: u64,
) -> Result<Tournament, String> {
    if tournament_name.trim().is_empty() {
        return Err("Ingresá un nombre para el torneo.".into());
    }
    if filters.is_empty() {
        return Err("Necesitás al menos un filtro de categoría para armar llaves.".into());
    }

    let mut grouped: Vec<Vec<BracketCompetitor>> = vec![Vec::new(); filters.len()];
    let mut unassigned = Vec::new();

    for comp in competitors {
        if let Some((idx, _)) = filters.iter().enumerate().find(|(_, f)| f.matches(&comp)) {
            grouped[idx].push(comp);
        } else {
            unassigned.push(comp);
        }
    }

    let mut brackets = Vec::new();
    for (idx, (filter, comps)) in filters.iter().zip(grouped.into_iter()).enumerate() {
        if comps.is_empty() {
            continue;
        }
        let bracket_id = format!("{tournament_id}-b{}", idx + 1);
        let seed = now_ms.wrapping_add(((idx as u64) + 1) * 7919);
        brackets.push(build_bracket(bracket_id, filter, comps, Some(seed)));
    }

    Ok(Tournament {
        id: tournament_id,
        name: tournament_name.trim().to_string(),
        created_at_ms: now_ms,
        updated_at_ms: now_ms,
        brackets,
        unassigned_competitors: unassigned,
    })
}

pub fn default_filter_templates(now_ms: u64) -> Vec<FilterTemplate> {
    vec![FilterTemplate {
        id: "tpl-itf-base".into(),
        name: "Plantilla Base ITF (Editable)".into(),
        description:
            "Ejemplo de categorías juveniles y adultos (Gups y Cinturones Negros) listo para editar o duplicar."
                .into(),
        updated_at_ms: now_ms,
        filters: vec![
            CategoryFilter {
                id: "f-negros-masc-75".into(),
                name: "Cinturones Negros Adultos B (21+) · hasta 75 kg".into(),
                gender: GenderFilter::Male,
                min_age: Some(21),
                max_age: None,
                min_weight_kg: None,
                max_weight_kg: Some(75.0),
                allowed_belts: vec![
                    "dan_1".into(),
                    "dan_2".into(),
                    "dan_3".into(),
                    "dan_4_plus".into(),
                ],
                has_third_place_match: false,
            },
            CategoryFilter {
                id: "f-negros-masc-plus75".into(),
                name: "Cinturones Negros Adultos B (21+) · más de 75 kg".into(),
                gender: GenderFilter::Male,
                min_age: Some(21),
                max_age: None,
                min_weight_kg: Some(75.1),
                max_weight_kg: None,
                allowed_belts: vec![
                    "dan_1".into(),
                    "dan_2".into(),
                    "dan_3".into(),
                    "dan_4_plus".into(),
                ],
                has_third_place_match: false,
            },
            CategoryFilter {
                id: "f-negros-fem".into(),
                name: "Cinturones Negros Femenino Adultos (18+)".into(),
                gender: GenderFilter::Female,
                min_age: Some(18),
                max_age: None,
                min_weight_kg: None,
                max_weight_kg: None,
                allowed_belts: vec![
                    "dan_1".into(),
                    "dan_2".into(),
                    "dan_3".into(),
                    "dan_4_plus".into(),
                ],
                has_third_place_match: false,
            },
            CategoryFilter {
                id: "f-gups-adultos".into(),
                name: "Gups Color Adultos (18+) · Verde a Punta Negra".into(),
                gender: GenderFilter::Any,
                min_age: Some(18),
                max_age: None,
                min_weight_kg: None,
                max_weight_kg: None,
                allowed_belts: vec![
                    "verde".into(),
                    "punta_azul".into(),
                    "azul".into(),
                    "punta_roja".into(),
                    "rojo".into(),
                    "punta_negra".into(),
                ],
                has_third_place_match: false,
            },
            CategoryFilter {
                id: "f-juveniles".into(),
                name: "Juveniles (14 a 17 años) · Todos los cinturones".into(),
                gender: GenderFilter::Any,
                min_age: Some(14),
                max_age: Some(17),
                min_weight_kg: None,
                max_weight_kg: None,
                allowed_belts: Vec::new(),
                has_third_place_match: false,
            },
        ],
    }]
}

pub fn write_sample_competitors_csv(target_dir: &Path) -> Result<PathBuf, String> {
    fs::create_dir_all(target_dir)
        .map_err(|e| format!("No se pudo crear la carpeta de exportación: {e}"))?;
    let full_path = target_dir.join("planilla-modelo-competidores-itf.csv");
    let content = "\u{FEFF}Nombre;Edad;Peso;Cinturon;Sexo;Escuela\r\n\
Martín González;24;71.5;Negro I Dan;Masculino;Dojang Central\r\n\
Lucas Pérez;26;74.0;Negro II Dan;Masculino;Dojang Norte\r\n\
Diego Romero;22;68.5;Negro 1° Dan;Masculino;Dojang Central\r\n\
Nicolás Silva;28;73.0;Negro III Dan;Masculino;Escuela Sur\r\n\
Facundo Torres;25;70.0;Negro I Dan;Masculino;Academia Este\r\n\
Matías Fernández;29;82.0;Negro II Dan;Masculino;Dojang Central\r\n\
Julián Acosta;23;79.5;Negro I Dan;Masculino;Escuela Sur\r\n\
Tomás Herrera;31;86.0;Negro III Dan;Masculino;Dojang Norte\r\n\
Camila Rojas;22;58.0;Negro I Dan;Femenino;Dojang Central\r\n\
Sofía Morales;24;62.0;Negro II Dan;Femenino;Academia Este\r\n\
Valentina Castro;20;60.5;Negro 1° Dan;Femenino;Escuela Sur\r\n\
Agustín Ruiz;16;61.0;Azul;Masculino;Dojang Norte\r\n\
Lautaro Díaz;15;57.0;Rojo;Masculino;Dojang Central\r\n\
Micaela Vera;16;54.0;Verde;Femenino;Escuela Sur\r\n\
Bruno López;12;44.0;Amarillo;Masculino;Dojang Central\r\n";

    fs::write(&full_path, content)
        .map_err(|e| format!("No se pudo crear la planilla modelo: {e}"))?;
    Ok(full_path)
}

fn html_escape(input: &str) -> String {
    input
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

fn sanitize_filename(input: &str) -> String {
    let cleaned: String = fold_spanish(input)
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let trimmed = cleaned.trim_matches('-');
    if trimmed.is_empty() {
        "torneo-itf".to_string()
    } else {
        trimmed.chars().take(48).collect()
    }
}

/// Genera un documento HTML 100% offline con fondo blanco A4 horizontal listo para imprimir
/// o guardar como PDF desde cualquier navegador o llevar a imprenta.
pub fn build_printable_brackets_html(
    tournament: &Tournament,
    only_bracket_id: Option<&str>,
) -> Result<String, String> {
    let selected: Vec<&Bracket> = if let Some(bid) = only_bracket_id {
        tournament
            .brackets
            .iter()
            .filter(|b| b.id == bid)
            .collect()
    } else {
        tournament.brackets.iter().collect()
    };

    if selected.is_empty() {
        return Err("No hay llaves disponibles para exportar.".into());
    }

    let mut sheets_html = String::new();
    for b in &selected {
        let mut columns_html = String::new();
        for r_idx in 0..b.total_rounds {
            let r_title = b.round_title(r_idx, false);
            let mut round_matches: Vec<&BracketMatch> = b
                .matches
                .iter()
                .filter(|m| m.round_index == r_idx)
                .collect();
            round_matches.sort_by_key(|m| m.match_index);

            let mut cards_html = String::new();
            for m in round_matches {
                let blue_txt = m
                    .blue
                    .as_ref()
                    .map(|c| {
                        if c.dojang.is_empty() {
                            html_escape(&c.name)
                        } else {
                            format!("{} <span class='doj'>({})</span>", html_escape(&c.name), html_escape(&c.dojang))
                        }
                    })
                    .unwrap_or_else(|| if m.is_bye { "<em>BYE</em>".into() } else { "&nbsp;".into() });

                let red_txt = m
                    .red
                    .as_ref()
                    .map(|c| {
                        if c.dojang.is_empty() {
                            html_escape(&c.name)
                        } else {
                            format!("{} <span class='doj'>({})</span>", html_escape(&c.name), html_escape(&c.dojang))
                        }
                    })
                    .unwrap_or_else(|| if m.is_bye { "<em>BYE (Pase libre)</em>".into() } else { "&nbsp;".into() });

                let blue_win = m.winner_id.as_deref().is_some()
                    && m.blue.as_ref().map(|c| c.id.as_str()) == m.winner_id.as_deref();
                let red_win = m.winner_id.as_deref().is_some()
                    && m.red.as_ref().map(|c| c.id.as_str()) == m.winner_id.as_deref();
                let tag = m
                    .score_summary
                    .as_deref()
                    .map(html_escape)
                    .unwrap_or_else(|| format!("M{}", m.match_index + 1));

                cards_html.push_str(&format!(
                    "<div class='match'>\
                       <div class='mhead'><span>Cruce {}</span><span>{}</span></div>\
                       <div class='slot blue{}'><span class='side'>AZUL</span><span class='nm'>{}</span></div>\
                       <div class='slot red{}'><span class='side'>ROJO</span><span class='nm'>{}</span></div>\
                     </div>",
                    m.match_index + 1,
                    tag,
                    if blue_win { " win" } else { "" },
                    blue_txt,
                    if red_win { " win" } else { "" },
                    red_txt
                ));
            }

            columns_html.push_str(&format!(
                "<div class='round-col'>\
                   <div class='round-title'>{}</div>\
                   <div class='round-body'>{}</div>\
                 </div>",
                html_escape(&r_title),
                cards_html
            ));
        }

        // Podio + 3.º puesto
        let final_match = b
            .matches
            .iter()
            .find(|m| m.round_index + 1 == b.total_rounds && !m.is_third_place);
        let first_name = if b.competitors.len() == 1 {
            Some(b.competitors[0].name.as_str())
        } else {
            final_match
                .and_then(|m| m.winner_id.as_deref())
                .and_then(|wid| b.competitors.iter().find(|c| c.id == wid))
                .map(|c| c.name.as_str())
        };
        let second_name = final_match.and_then(|m| {
            let wid = m.winner_id.as_deref()?;
            match (&m.blue, &m.red) {
                (Some(bl), Some(rd)) => Some(if bl.id == wid { rd.name.as_str() } else { bl.name.as_str() }),
                _ => None,
            }
        });

        let mut third_names: Vec<&str> = Vec::new();
        if b.has_third_place_match {
            if let Some(tp) = &b.third_place_match {
                if let Some(wid) = tp.winner_id.as_deref() {
                    if let Some(c) = b.competitors.iter().find(|c| c.id == wid) {
                        third_names.push(c.name.as_str());
                    }
                }
            }
        } else if b.total_rounds >= 2 {
            for s in b.matches.iter().filter(|m| m.round_index + 2 == b.total_rounds && !m.is_bye) {
                if let (Some(wid), Some(bl), Some(rd)) = (s.winner_id.as_deref(), &s.blue, &s.red) {
                    third_names.push(if bl.id == wid { rd.name.as_str() } else { bl.name.as_str() });
                }
            }
        }

        let third_rows = if b.has_third_place_match {
            format!(
                "<div class='podium-row'><strong>3.º Bronce:</strong> <span>{}</span></div>",
                third_names.first().map(|s| html_escape(s)).unwrap_or_else(|| "______________________".into())
            )
        } else {
            format!(
                "<div class='podium-row'><strong>3.º Bronce A:</strong> <span>{}</span></div>\
                 <div class='podium-row'><strong>3.º Bronce B:</strong> <span>{}</span></div>",
                third_names.first().map(|s| html_escape(s)).unwrap_or_else(|| "______________________".into()),
                third_names.get(1).map(|s| html_escape(s)).unwrap_or_else(|| "______________________".into())
            )
        };

        let third_mode_label = if b.has_third_place_match {
            "Con pelea por 3.º puesto"
        } else {
            "Dos terceros puestos (ITF)"
        };

        sheets_html.push_str(&format!(
            "<section class='sheet'>\
               <header class='sheet-header'>\
                 <div>\
                   <div class='tourn-label'>{} · TAEKWONDO ITF</div>\
                   <h1>{}</h1>\
                   <div class='meta'>{} · {} competidores · {}</div>\
                 </div>\
                 <div class='brand'>ITF Point System</div>\
               </header>\
               <div class='tree'>{}</div>\
               <footer class='sheet-footer'>\
                 <div class='podium'>\
                   <div class='podium-title'>PODIO OFICIAL</div>\
                   <div class='podium-row'><strong>1.º Oro:</strong> <span>{}</span></div>\
                   <div class='podium-row'><strong>2.º Plata:</strong> <span>{}</span></div>\
                   {}\
                 </div>\
                 <div class='sign'>\
                   <div>Jefe de Mesa: ___________________________</div>\
                   <div>Árbitro Central: ________________________</div>\
                 </div>\
               </footer>\
             </section>",
            html_escape(&tournament.name),
            html_escape(&b.name),
            html_escape(&b.category_summary),
            b.competitors.len(),
            third_mode_label,
            columns_html,
            first_name.map(html_escape).unwrap_or_else(|| "______________________".into()),
            second_name.map(html_escape).unwrap_or_else(|| "______________________".into()),
            third_rows
        ));
    }

    Ok(format!(
        "<!doctype html><html lang='es'><head><meta charset='UTF-8'/>\
         <title>Llaves — {}</title>\
         <style>\
           @page {{ size: A4 landscape; margin: 10mm; }}\
           * {{ box-sizing: border-box; }}\
           body {{ margin: 0; font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; background: #fff; }}\
           .toolbar {{ padding: 10px 16px; background: #0d1422; color: #fff; display: flex; justify-content: space-between; align-items: center; }}\
           .toolbar button {{ background: #1d5ce6; color: #fff; border: 0; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; }}\
           @media print {{ .toolbar {{ display: none; }} .sheet {{ page-break-after: always; padding: 0; }} .sheet:last-child {{ page-break-after: auto; }} }}\
           .sheet {{ padding: 18px 22px; min-height: 185mm; display: flex; flex-direction: column; justify-content: space-between; }}\
           .sheet-header {{ display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0f172a; padding-bottom: 8px; margin-bottom: 14px; }}\
           .tourn-label {{ font-size: 11px; font-weight: 800; letter-spacing: 0.12em; color: #475569; text-transform: uppercase; }}\
           h1 {{ margin: 2px 0; font-size: 20px; font-weight: 900; }}\
           .meta {{ font-size: 12px; color: #334155; }}\
           .brand {{ font-size: 11px; font-weight: 800; color: #1d5ce6; border: 1.5px solid #1d5ce6; padding: 4px 10px; border-radius: 6px; text-transform: uppercase; }}\
           .tree {{ display: flex; gap: 18px; align-items: stretch; flex: 1; }}\
           .round-col {{ flex: 1; min-width: 180px; display: flex; flex-direction: column; }}\
           .round-title {{ text-align: center; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; background: #f1f5f9; border: 1px solid #cbd5e1; padding: 4px; border-radius: 6px; margin-bottom: 10px; }}\
           .round-body {{ flex: 1; display: flex; flex-direction: column; justify-content: space-around; gap: 10px; }}\
           .match {{ border: 1.5px solid #334155; border-radius: 8px; overflow: hidden; }}\
           .mhead {{ display: flex; justify-content: space-between; font-size: 10px; font-weight: 700; background: #f8fafc; padding: 3px 8px; border-bottom: 1px solid #cbd5e1; color: #475569; }}\
           .slot {{ display: flex; align-items: center; gap: 6px; padding: 6px 8px; font-size: 12px; }}\
           .slot.blue {{ border-left: 4px solid #1d5ce6; border-bottom: 1px solid #e2e8f0; }}\
           .slot.red {{ border-left: 4px solid #d61f26; }}\
           .slot.win {{ background: #eff6ff; font-weight: 800; }}\
           .slot.red.win {{ background: #fef2f2; }}\
           .side {{ font-size: 9px; font-weight: 800; color: #64748b; width: 32px; }}\
           .nm {{ flex: 1; }}\
           .doj {{ font-size: 10px; color: #64748b; font-weight: 400; }}\
           .sheet-footer {{ display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; border-top: 2px solid #cbd5e1; padding-top: 10px; margin-top: 14px; }}\
           .podium {{ display: flex; flex-wrap: wrap; gap: 12px; align-items: center; font-size: 12px; }}\
           .podium-title {{ font-weight: 900; font-size: 11px; letter-spacing: 0.1em; color: #0f172a; }}\
           .sign {{ font-size: 11px; color: #334155; display: flex; flex-direction: column; gap: 8px; text-align: right; }}\
         </style></head><body>\
         <div class='toolbar'>\
           <span>ITF Point System — Vista de Impresión / PDF ({} llaves)</span>\
           <button onclick='window.print()'>Imprimir / Guardar como PDF</button>\
         </div>\
         {}\
         </body></html>",
        html_escape(&tournament.name),
        selected.len(),
        sheets_html
    ))
}

pub fn write_printable_brackets_html(
    target_dir: &Path,
    tournament: &Tournament,
    only_bracket_id: Option<&str>,
) -> Result<PathBuf, String> {
    fs::create_dir_all(target_dir)
        .map_err(|e| format!("No se pudo crear la carpeta de exportación: {e}"))?;
    let slug = sanitize_filename(&tournament.name);
    let suffix = if only_bracket_id.is_some() {
        "-llave"
    } else {
        "-completo"
    };
    let full_path = target_dir.join(format!("llaves-{slug}{suffix}.html"));
    let html = build_printable_brackets_html(tournament, only_bracket_id)?;
    fs::write(&full_path, html)
        .map_err(|e| format!("No se pudo guardar el archivo imprimible: {e}"))?;
    Ok(full_path)
}

pub struct BracketStore {
    templates_path: PathBuf,
    tournaments_path: PathBuf,
    templates: Vec<FilterTemplate>,
    tournaments: Vec<Tournament>,
}

impl BracketStore {
    pub fn load(templates_path: PathBuf, tournaments_path: PathBuf, now_ms: u64) -> Self {
        let templates = if templates_path.exists() {
            fs::read_to_string(&templates_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Vec<FilterTemplate>>(&raw).ok())
                .filter(|v| !v.is_empty())
                .unwrap_or_else(|| default_filter_templates(now_ms))
        } else {
            default_filter_templates(now_ms)
        };

        let tournaments = if tournaments_path.exists() {
            fs::read_to_string(&tournaments_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Vec<Tournament>>(&raw).ok())
                .unwrap_or_default()
        } else {
            Vec::new()
        };

        Self {
            templates_path,
            tournaments_path,
            templates,
            tournaments,
        }
    }

    pub fn list_templates(&self) -> Vec<FilterTemplate> {
        self.templates.clone()
    }

    pub fn upsert_template(&mut self, template: FilterTemplate) -> Result<Vec<FilterTemplate>, String> {
        if template.name.trim().is_empty() {
            return Err("Ingresá un nombre para la plantilla.".into());
        }
        if let Some(pos) = self.templates.iter().position(|t| t.id == template.id) {
            self.templates[pos] = template;
        } else {
            self.templates.insert(0, template);
        }
        self.persist_templates()?;
        Ok(self.templates.clone())
    }

    pub fn delete_template(&mut self, id: &str) -> Result<Vec<FilterTemplate>, String> {
        self.templates.retain(|t| t.id != id);
        self.persist_templates()?;
        Ok(self.templates.clone())
    }

    pub fn list_tournaments(&self) -> Vec<Tournament> {
        self.tournaments.clone()
    }

    pub fn upsert_tournament(&mut self, tournament: Tournament) -> Result<Tournament, String> {
        if let Some(pos) = self.tournaments.iter().position(|t| t.id == tournament.id) {
            self.tournaments[pos] = tournament.clone();
        } else {
            self.tournaments.insert(0, tournament.clone());
        }
        self.persist_tournaments()?;
        Ok(tournament)
    }

    pub fn delete_tournament(&mut self, id: &str) -> Result<Vec<Tournament>, String> {
        self.tournaments.retain(|t| t.id != id);
        self.persist_tournaments()?;
        Ok(self.tournaments.clone())
    }

    pub fn get_tournament_mut(&mut self, id: &str) -> Result<&mut Tournament, String> {
        self.tournaments
            .iter_mut()
            .find(|t| t.id == id)
            .ok_or_else(|| "Torneo no encontrado.".to_string())
    }

    pub fn save_all_tournaments(&self) -> Result<(), String> {
        self.persist_tournaments()
    }

    fn persist_templates(&self) -> Result<(), String> {
        if let Some(parent) = self.templates_path.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("Error creando carpeta: {e}"))?;
        }
        let json = serde_json::to_string_pretty(&self.templates)
            .map_err(|e| format!("Error serializando plantillas: {e}"))?;
        fs::write(&self.templates_path, json)
            .map_err(|e| format!("No se pudo guardar plantillas en disco: {e}"))
    }

    fn persist_tournaments(&self) -> Result<(), String> {
        if let Some(parent) = self.tournaments_path.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("Error creando carpeta: {e}"))?;
        }
        let json = serde_json::to_string_pretty(&self.tournaments)
            .map_err(|e| format!("Error serializando torneos: {e}"))?;
        fs::write(&self.tournaments_path, json)
            .map_err(|e| format!("No se pudo guardar torneos en disco: {e}"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_belts_in_spanish_colors_and_gup_dan() {
        assert_eq!(normalize_belt("Blanco").as_deref(), Some("blanco"));
        assert_eq!(normalize_belt("10° Gup").as_deref(), Some("blanco"));
        assert_eq!(normalize_belt("Punta Amarilla").as_deref(), Some("punta_amarilla"));
        assert_eq!(normalize_belt("Rojo punta negra").as_deref(), Some("punta_negra"));
        assert_eq!(normalize_belt("Negro 1° Dan").as_deref(), Some("dan_1"));
        assert_eq!(normalize_belt("II Dan").as_deref(), Some("dan_2"));
        assert_eq!(normalize_belt("Negro III Dan").as_deref(), Some("dan_3"));
        assert_eq!(normalize_belt("4to Dan").as_deref(), Some("dan_4_plus"));
    }

    #[test]
    fn parses_csv_with_semicolons_and_groups_with_unassigned() {
        let csv = "\u{FEFF}Nombre;Edad;Peso;Cinturón;Sexo;Escuela\n\
                   Juan Pérez;25;72,5;Negro I Dan;Masculino;Dojang A\n\
                   Pedro Gómez;23;74;Negro II Dan;Masculino;Dojang A\n\
                   Carlos Ruiz;27;70;Negro 1° Dan;Masculino;Dojang B\n\
                   Diego Sosa;24;71;Negro III Dan;Masculino;Dojang C\n\
                   Mateo Díaz;11;38;Blanco;Masculino;Dojang B\n";

        let parsed = parse_competitors_file("inscriptos.csv", csv.as_bytes()).unwrap();
        assert_eq!(parsed.competitors.len(), 5);
        assert!(parsed.warnings.is_empty());

        let templates = default_filter_templates(1_000);
        let tournament = generate_tournament_from_filters(
            "t-1".into(),
            "Torneo Prueba".into(),
            parsed.competitors,
            &templates[0].filters,
            1_000,
        )
        .unwrap();

        // 4 adultos negros <= 75kg entran en la 1.ª categoría; el niño de 11 años queda sin asignar
        assert_eq!(tournament.brackets.len(), 1);
        assert_eq!(tournament.brackets[0].competitors.len(), 4);
        assert_eq!(tournament.unassigned_competitors.len(), 1);
        assert_eq!(tournament.unassigned_competitors[0].name, "Mateo Díaz");

        // Verificar que los 2 compañeros de Dojang A NO se crucen en primera ronda
        for m in tournament.brackets[0]
            .matches
            .iter()
            .filter(|m| m.round_index == 0)
        {
            if let (Some(b), Some(r)) = (&m.blue, &m.red) {
                assert!(!same_dojang(b, r), "Compañeros del mismo Dojang cruzados en 1.ª ronda");
            }
        }
    }

    #[test]
    fn builds_five_competitor_bracket_with_three_byes_and_optional_third_place() {
        let filter = CategoryFilter {
            id: "f1".into(),
            name: "Negros 75kg".into(),
            gender: GenderFilter::Male,
            min_age: Some(21),
            max_age: None,
            min_weight_kg: None,
            max_weight_kg: Some(75.0),
            allowed_belts: vec!["dan_1".into()],
            has_third_place_match: true,
        };

        let comps: Vec<BracketCompetitor> = (1..=5)
            .map(|i| BracketCompetitor {
                id: format!("c{i}"),
                name: format!("Competidor {i}"),
                age: Some(25),
                weight_kg: Some(72.0),
                belt_raw: "Negro I Dan".into(),
                belt_code: Some("dan_1".into()),
                gender: Gender::Male,
                dojang: format!("Dojang {i}"),
            })
            .collect();

        let bracket = build_bracket("b1".into(), &filter, comps, Some(42));
        assert_eq!(bracket.total_rounds, 3); // cuadro de 8 (4 cuartos, 2 semis, 1 final)
        let r1_byes = bracket
            .matches
            .iter()
            .filter(|m| m.round_index == 0 && m.is_bye)
            .count();
        assert_eq!(r1_byes, 3);
        assert!(bracket.third_place_match.is_some());

        // Los 3 BYEs deben haberse propagado automáticamente a las semifinales (ronda 1)
        let r2_filled_slots: usize = bracket
            .matches
            .iter()
            .filter(|m| m.round_index == 1)
            .map(|m| usize::from(m.blue.is_some()) + usize::from(m.red.is_some()))
            .sum();
        assert_eq!(r2_filled_slots, 3);
    }

    #[test]
    fn parses_real_sample_xlsx_if_present() {
        let sample_path = Path::new("../ejemplo-competidores-itf.xlsx");
        if !sample_path.exists() {
            return;
        }
        let bytes = fs::read(sample_path).unwrap();
        let parsed = parse_competitors_file("ejemplo-competidores-itf.xlsx", &bytes).unwrap();
        assert_eq!(parsed.competitors.len(), 18);
        assert!(
            parsed.warnings.is_empty(),
            "Warnings inesperados: {:?}",
            parsed.warnings
        );
    }

    #[test]
    fn swap_competitors_repropagates_bye_and_move_between_brackets_works() {
        let filter_a = CategoryFilter {
            id: "fa".into(),
            name: "Llave A".into(),
            gender: GenderFilter::Male,
            min_age: Some(21),
            max_age: None,
            min_weight_kg: None,
            max_weight_kg: Some(75.0),
            allowed_belts: vec!["dan_1".into()],
            has_third_place_match: false,
        };
        let filter_b = CategoryFilter {
            id: "fb".into(),
            name: "Llave B".into(),
            gender: GenderFilter::Male,
            min_age: Some(21),
            max_age: None,
            min_weight_kg: Some(75.1),
            max_weight_kg: None,
            allowed_belts: vec!["dan_1".into()],
            has_third_place_match: true,
        };

        let make_comp = |id: &str, name: &str| BracketCompetitor {
            id: id.into(),
            name: name.into(),
            age: Some(25),
            weight_kg: Some(72.0),
            belt_raw: "Negro I Dan".into(),
            belt_code: Some("dan_1".into()),
            gender: Gender::Male,
            dojang: "Dojang".into(),
        };

        let mut bracket_a = build_bracket(
            "ba".into(),
            &filter_a,
            vec![
                make_comp("c1", "Uno"),
                make_comp("c2", "Dos"),
                make_comp("c3", "Tres"),
            ],
            None,
        );
        // En cuadro de 3: m0 tiene c1 vs BYE (c1 pasa a final azul), m1 tiene c2 vs c3
        let final_match = bracket_a
            .matches
            .iter()
            .find(|m| m.round_index == 1)
            .unwrap();
        assert_eq!(final_match.blue.as_ref().unwrap().id, "c1");

        // Intercambiamos c1 con c3 -> ahora c3 hereda el BYE y aparece en la final azul
        bracket_a.swap_competitors("c1", "c3").unwrap();
        let final_after = bracket_a
            .matches
            .iter()
            .find(|m| m.round_index == 1)
            .unwrap();
        assert_eq!(final_after.blue.as_ref().unwrap().id, "c3");

        // Mover c2 de Llave A hacia Llave B
        let bracket_b = build_bracket(
            "bb".into(),
            &filter_b,
            vec![make_comp("c4", "Cuatro"), make_comp("c5", "Cinco")],
            None,
        );
        let mut tourn = Tournament {
            id: "t-move".into(),
            name: "Torneo".into(),
            created_at_ms: 100,
            updated_at_ms: 100,
            brackets: vec![bracket_a, bracket_b],
            unassigned_competitors: vec![make_comp("c6", "Seis")],
        };

        // Mover sin asignar c6 -> Llave B (pasa a 3 competidores)
        move_competitor_in_tournament(&mut tourn, "c6", None, Some("bb"), 200).unwrap();
        assert_eq!(tourn.unassigned_competitors.len(), 0);
        assert_eq!(tourn.brackets[1].competitors.len(), 3);

        // Mover c2 de Llave A -> Llave B (A queda en 2, B pasa a 4 con 3.º puesto)
        move_competitor_in_tournament(&mut tourn, "c2", Some("ba"), Some("bb"), 300).unwrap();
        assert_eq!(tourn.brackets[0].competitors.len(), 2);
        assert_eq!(tourn.brackets[1].competitors.len(), 4);
        assert!(tourn.brackets[1].third_place_match.is_some());
    }

    #[test]
    fn recording_semifinals_advances_winners_to_final_and_losers_to_third_place() {
        let filter = CategoryFilter {
            id: "f-4".into(),
            name: "Negros 75kg".into(),
            gender: GenderFilter::Male,
            min_age: Some(21),
            max_age: None,
            min_weight_kg: None,
            max_weight_kg: Some(75.0),
            allowed_belts: vec!["dan_1".into()],
            has_third_place_match: true,
        };
        let comps: Vec<BracketCompetitor> = (1..=4)
            .map(|i| BracketCompetitor {
                id: format!("c{i}"),
                name: format!("Atleta {i}"),
                age: Some(25),
                weight_kg: Some(72.0),
                belt_raw: "I Dan".into(),
                belt_code: Some("dan_1".into()),
                gender: Gender::Male,
                dojang: format!("D{i}"),
            })
            .collect();

        let mut bracket = build_bracket("b4".into(), &filter, comps, None);
        let semi1_id = bracket.matches[0].id.clone();
        let semi2_id = bracket.matches[1].id.clone();
        let final_id = bracket.matches[2].id.clone();
        let tp_id = bracket.third_place_match.as_ref().unwrap().id.clone();

        // Semi 1: gana c1 (pierde c3)
        let s1_blue = bracket.matches[0].blue.as_ref().unwrap().id.clone();
        let s1_red = bracket.matches[0].red.as_ref().unwrap().id.clone();
        bracket
            .record_match_result(&semi1_id, &s1_blue, "3-1".into(), false)
            .unwrap();
        assert!(bracket.locked);

        // Semi 2: gana red (pierde blue)
        let s2_blue = bracket.matches[1].blue.as_ref().unwrap().id.clone();
        let s2_red = bracket.matches[1].red.as_ref().unwrap().id.clone();
        bracket
            .record_match_result(&semi2_id, &s2_red, "W.O.".into(), true)
            .unwrap();

        // Final lista con ambos ganadores
        let final_m = bracket.find_match(&final_id).unwrap();
        assert_eq!(final_m.status, BracketMatchStatus::Ready);
        assert_eq!(final_m.blue.as_ref().unwrap().id, s1_blue);
        assert_eq!(final_m.red.as_ref().unwrap().id, s2_red);

        // 3.º puesto listo con ambos perdedores
        let tp_m = bracket.find_match(&tp_id).unwrap();
        assert_eq!(tp_m.status, BracketMatchStatus::Ready);
        assert_eq!(tp_m.blue.as_ref().unwrap().id, s1_red);
        assert_eq!(tp_m.red.as_ref().unwrap().id, s2_blue);

        // Finalizar 3.º puesto y Final
        bracket
            .record_match_result(&tp_id, &s1_red, "2-1".into(), false)
            .unwrap();
        bracket
            .record_match_result(&final_id, &s2_red, "4-0".into(), false)
            .unwrap();

        assert_eq!(bracket.champion_id.as_deref(), Some(s2_red.as_str()));
        assert_eq!(
            bracket.third_place_match.as_ref().unwrap().winner_id.as_deref(),
            Some(s1_red.as_str())
        );
    }
}
