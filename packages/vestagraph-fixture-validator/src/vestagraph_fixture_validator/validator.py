"""Checks fixture files against their JSON Schema 2020-12 schemas (decision 0018, BE-07).

Ported from the C# ``FixtureValidator.cs``. Convention: ``data/NAME.json`` is checked against
``schema/NAME.schema.json``, and so is ``reference/NAME.json`` (real official data such as code
tables, kept apart from the invented data). Any file in ``test-cases/`` or ``generated/`` names its
schema in a top-level ``$schema`` field (a path relative to the file, such as
``../schema/test-case.schema.json``).

The two validators must accept and reject exactly the same files, so each place where the Python
library behaves differently from JsonSchema.Net (the C# library) is settled here and tested in
``tests/test_fixtures_parity_probes.py``:

* ``format`` is an annotation, never an assertion. The library only checks it when given a
  format checker, and none is given. (JsonSchema.Net's 2020-12 default is the same.)
* Decimals are read as exact fractions (``Fraction``), so ``minimum``, ``maximum`` and
  ``multipleOf`` are exact, and a whole-valued decimal such as ``5.0`` is an integer.
* ``pattern`` is ASCII only (``\\d`` is 0-9), as .NET's ECMAScript mode is; Python's default
  would also accept other scripts' digits.
* A ``$ref`` is resolved only from the schema files in the schema folder, by their ``$id``.
  Nothing is ever fetched from the network; an unknown reference is reported as a problem.

Two deliberate differences, added after the C# validator was removed (decision 0049): a number
with an exponent (``1e2``) and a key repeated in one object are refused as not valid JSON (#258,
#207), as ``vestagraph_area``'s reader already does.
"""

import json
import re
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from decimal import Decimal
from fractions import Fraction
from pathlib import Path
from typing import Any, cast

from jsonschema import Draft202012Validator, TypeChecker, validators
from jsonschema.exceptions import ValidationError
from jsonschema.protocols import Validator
from referencing import Registry, Resource
from referencing.exceptions import CannotDetermineSpecification, Unresolvable
from referencing.jsonschema import DRAFT202012

SCHEMA_SUFFIX = ".schema.json"


@dataclass(frozen=True)
class FixtureProblem:
    """One thing wrong with one fixture file."""

    file: str
    location: str
    message: str

    def __str__(self) -> str:
        return f"{self.file}: {self.location}: {self.message}"


def find_repository_root(start: Path) -> Path:
    """The nearest folder at or above ``start`` that holds ``packages/fixtures/schema``."""
    for folder in (start.resolve(), *start.resolve().parents):
        if (folder / "packages" / "fixtures" / "schema").is_dir():
            return folder
    message = f"packages/fixtures/schema not found above {start}."
    raise FileNotFoundError(message)


# --- The validator class ----------------------------------------------------------------------


def _is_integer(_checker: TypeChecker, instance: object) -> bool:
    """JSON Schema 2020-12: a number with no fractional part is an integer (``5.0``, ``1e2``)."""
    if isinstance(instance, bool):
        return False
    if isinstance(instance, int):
        return True
    if isinstance(instance, Fraction):
        return instance.denominator == 1
    return isinstance(instance, float) and instance.is_integer()


def _pattern(
    validator: Draft202012Validator, pattern: str, instance: object, _schema: object
) -> Iterator[ValidationError]:
    # Same as the library's own ``pattern`` (an unanchored search), but ASCII only.
    if validator.is_type(instance, "string") and not re.search(pattern, str(instance), re.ASCII):
        yield ValidationError(f"{instance!r} does not match {pattern!r}")


def _properties(
    validator: Draft202012Validator, properties: dict[str, Any], instance: object, _schema: object
) -> Iterator[ValidationError]:
    # Same as the library's own ``properties``, with one fix: jsonschema 4.26 leaves the property
    # name out of the path of an error from a ``false`` subschema (``"value": false`` in our
    # schemas means "no value here"), so the pointer would name the parent instead of the property.
    # Errors from other subschemas already carry the name. ``false`` under any other keyword that
    # adds a path part (items, patternProperties...) would lose it the same way; a test checks that
    # the schemas use none.
    if not isinstance(instance, dict):
        return
    for name, subschema in properties.items():
        if name in instance:
            for error in validator.descend(instance[name], subschema, path=name, schema_path=name):
                if subschema is False:
                    error.path.appendleft(name)
                    error.schema_path.appendleft(name)
                    error.validator = "false"  # the library leaves it as None
                yield error


def _pattern_properties(
    validator: Draft202012Validator,
    pattern_properties: dict[str, Any],
    instance: object,
    _schema: object,
) -> Iterator[ValidationError]:
    # Same as the library's own ``patternProperties``, with ASCII-only matching like ``pattern``.
    if not isinstance(instance, dict):
        return
    for pattern, subschema in pattern_properties.items():
        for key, value in instance.items():
            if re.search(pattern, key, re.ASCII):
                yield from validator.descend(value, subschema, path=key, schema_path=pattern)


def _extend(
    base: type[Validator],
    overrides: dict[str, Any],
    type_checker: TypeChecker,
) -> type[Validator]:
    # The stubs leave ``validators.extend`` untyped, so the call goes through a cast.
    extend = cast("Callable[..., type[Validator]]", validators.extend)
    return extend(base, validators=overrides, type_checker=type_checker)


_Validator = _extend(
    Draft202012Validator,
    {
        "pattern": _pattern,
        "patternProperties": _pattern_properties,
        "properties": _properties,
    },
    Draft202012Validator.TYPE_CHECKER.redefine("integer", _is_integer),
)


# --- Reading ----------------------------------------------------------------------------------


def _reject_constant(name: str) -> object:
    message = f"{name} is not allowed in JSON"
    raise ValueError(message)


def _exact_decimal(text: str) -> Fraction:
    # Stricter than the C# validator (#258): a huge exponent (1e30000000) takes seconds to read as
    # a Fraction, and the fixtures write decimals plainly.
    if "e" in text or "E" in text:
        message = f"the number {text} has an exponent; write it as a plain decimal"
        raise ValueError(message)
    return Fraction(text)


def _unique_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    # Stricter than the C# validator (#207): a repeated key is refused rather than letting the
    # last value silently win, so the schema never misses the first one.
    obj: dict[str, Any] = {}
    for key, value in pairs:
        if key in obj:
            message = f"the key '{key}' appears twice in one object"
            raise ValueError(message)
        obj[key] = value
    return obj


def _parse(text: str) -> Any:
    """Read JSON text with decimals as exact fractions.

    NaN, Infinity, numbers with an exponent and duplicate keys are refused.
    """
    return json.loads(
        text,
        parse_float=_exact_decimal,
        parse_constant=_reject_constant,
        object_pairs_hook=_unique_keys,
    )


def _read_text(path: Path) -> str:
    # Like .NET's File.ReadAllText: a byte-order mark is dropped and bytes that are not UTF-8 are
    # replaced, not rejected.
    return path.read_bytes().decode("utf-8-sig", errors="replace")


def _load_registry(schema_directory: Path) -> tuple[Registry[Any], dict[str, Any]]:
    """Every ``*.schema.json`` file, registered under its ``$id`` so ``$ref`` finds it."""
    registry: Registry[Any] = Registry()
    by_file_name: dict[str, Any] = {}
    for path in sorted(schema_directory.glob("*" + SCHEMA_SUFFIX)):
        contents = _parse(_read_text(path))
        resource = Resource.from_contents(contents, default_specification=DRAFT202012)
        registry = registry.with_resource(resource.id() or f"urn:vestagraph:{path.name}", resource)
        by_file_name[path.name] = contents
    return registry, by_file_name


# --- Validating -------------------------------------------------------------------------------


def _pointer(path: Any) -> str:
    """A JSON Pointer (RFC 6901) for a path of keys and indexes; the whole value is ``/``."""
    parts = [str(part).replace("~", "~0").replace("/", "~1") for part in path]
    return "/" + "/".join(parts)


def _decimal_text(match: re.Match[str]) -> str:
    fraction = Fraction(int(match.group(1)), int(match.group(2)))
    if fraction.denominator == 1:
        return str(fraction.numerator)
    remaining = fraction.denominator
    for factor in (2, 5):
        while remaining % factor == 0:
            remaining //= factor
    if remaining == 1:
        return format(Decimal(fraction.numerator) / Decimal(fraction.denominator), "f")
    return f"{fraction.numerator}/{fraction.denominator}"


def _readable(message: str) -> str:
    """Show an exact fraction as written (``240000.5``), not as ``Fraction(480001, 2)``."""
    return re.sub(r"Fraction\((-?\d+), (\d+)\)", _decimal_text, message)


def _problems_of(error: ValidationError, schema_file_name: str) -> Iterator[FixtureProblem]:
    yield FixtureProblem(
        schema_file_name,
        _pointer(error.absolute_path),
        f"{error.validator}: {_readable(error.message)}",
    )
    for child in error.context or []:
        yield from _problems_of(child, schema_file_name)


def validate_instance(
    instance: Any, schema_file_name: str, schema_directory: Path
) -> list[FixtureProblem]:
    """Check one parsed JSON value against a schema file in ``schema_directory``."""
    if not schema_directory.is_dir():
        return [
            FixtureProblem(schema_file_name, "/", f"Schema folder not found: {schema_directory}.")
        ]

    # Each call uses its own registry. Every schema is loaded first so that
    # "$ref": "common.schema.json#/..." resolves against the $id of the shared definitions.
    try:
        registry, schemas = _load_registry(schema_directory)
    except (ValueError, CannotDetermineSpecification) as exception:
        return [
            FixtureProblem(schema_file_name, "/", f"A schema file could not be loaded: {exception}")
        ]

    target = schemas.get(schema_file_name)
    if target is None:
        return [
            FixtureProblem(schema_file_name, "/", f"Schema file not found in {schema_directory}.")
        ]

    try:
        errors = list(_Validator(target, registry=registry).iter_errors(instance))
    except Unresolvable as exception:
        return [FixtureProblem(schema_file_name, "/", f"A $ref could not be resolved: {exception}")]

    problems: list[FixtureProblem] = []
    for error in errors:
        for problem in _problems_of(error, schema_file_name):
            if problem not in problems:
                problems.append(problem)
    return problems


def _json_files(directory: Path) -> list[Path]:
    if not directory.is_dir():
        return []
    return sorted(
        (p for p in directory.iterdir() if p.is_file() and p.name.endswith(".json")),
        key=lambda p: p.name,
    )


def _file_name(path: str) -> str:
    return path.rsplit("/", 1)[-1]


def _validate_file(
    path: Path,
    expected_schema: str | None,
    schema_directory: Path,
) -> list[FixtureProblem]:
    name = path.name
    try:
        instance = _parse(_read_text(path))
    except (ValueError, RecursionError) as exception:
        return [FixtureProblem(name, "/", f"Not valid JSON: {exception}")]

    declared = instance.get("$schema") if isinstance(instance, dict) else None
    if declared is not None and not isinstance(declared, str):
        return [
            FixtureProblem(
                name,
                "/$schema",
                'Must be a string naming the schema, for example "../schema/NAME.schema.json".',
            )
        ]

    declared_name = None if declared is None else _file_name(declared)
    schema_name = expected_schema if expected_schema is not None else declared_name

    if schema_name is None:
        return [
            FixtureProblem(
                name,
                "/$schema",
                "Missing: name the schema this file follows, "
                'for example "../schema/NAME.schema.json".',
            )
        ]

    if (
        declared_name is not None
        and expected_schema is not None
        and declared_name != expected_schema
    ):
        return [
            FixtureProblem(
                name,
                "/$schema",
                f"Names {declared_name} but the file name requires {expected_schema}.",
            )
        ]

    return [
        FixtureProblem(name, p.location, p.message)
        for p in validate_instance(instance, schema_name, schema_directory)
    ]


def validate_fixtures(fixtures_directory: Path) -> list[FixtureProblem]:
    """Check every data, reference, evaluation, test-case and generated file in a folder."""
    problems: list[FixtureProblem] = []
    schema_directory = fixtures_directory / "schema"
    checked_files = 0

    for path in _json_files(fixtures_directory / "data"):
        checked_files += 1
        expected = path.name.removesuffix(".json") + SCHEMA_SUFFIX
        problems.extend(_validate_file(path, expected, schema_directory))

    for path in _json_files(fixtures_directory / "reference"):
        # Real official data (code tables), not invented like data/; same name-to-schema rule.
        checked_files += 1
        expected = path.name.removesuffix(".json") + SCHEMA_SUFFIX
        problems.extend(_validate_file(path, expected, schema_directory))

    for path in _json_files(fixtures_directory / "evaluation"):
        # The AI evaluation set (AI-03); same name-to-schema rule. The folder may be absent.
        checked_files += 1
        expected = path.name.removesuffix(".json") + SCHEMA_SUFFIX
        problems.extend(_validate_file(path, expected, schema_directory))

    for folder in ("test-cases", "generated"):
        # The generator's output lives in generated/. The folder may be absent; make generated-check
        # insists the committed file is current.
        for path in _json_files(fixtures_directory / folder):
            checked_files += 1
            problems.extend(_validate_file(path, None, schema_directory))

    if checked_files == 0:
        problems.append(
            FixtureProblem(
                str(fixtures_directory),
                "/",
                "No fixture files found in data/, test-cases/ or generated/.",
            )
        )
    return problems
