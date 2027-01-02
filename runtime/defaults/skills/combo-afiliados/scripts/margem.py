"""Calcular comissão de afiliado e cenários de aquisição sem consultar serviços externos."""
import argparse
from decimal import Decimal, InvalidOperation
import json
import logging
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--config', type=Path, help='Arquivo JSON com entradas; opções de linha de comando têm prioridade.')
    for name in ['price', 'commission_percent', 'commission_flat', 'refund_percent', 'fees', 'conversion_percent', 'cpc']:
        parser.add_argument('--' + name.replace('_', '-'), dest=name)
    parser.add_argument('--currency', default=None)
    parser.add_argument('--verbose', action='store_true')
    args = parser.parse_args()
    logging.basicConfig(level=logging.DEBUG if args.verbose else logging.WARNING)
    try:
        values = json.loads(args.config.read_text(encoding='utf-8')) if args.config else {}
        if not isinstance(values, dict):
            raise ValueError('A configuração deve ser um objeto JSON.')
        values.update({name: value for name, value in vars(args).items() if name not in ['config', 'verbose'] and value is not None})
        numeric = {}
        for name in ['price', 'commission_percent', 'commission_flat', 'refund_percent', 'fees', 'conversion_percent', 'cpc']:
            value = values.get(name)
            if value is None:
                continue
            number = Decimal(str(value))
            if not number.is_finite() or number < 0 or name.endswith('_percent') and number > 100:
                raise ValueError('Entrada inválida: ' + name)
            numeric[name] = number
        if 'price' not in numeric or ('commission_percent' in numeric) == ('commission_flat' in numeric):
            raise ValueError('Informe --price e exatamente uma comissão: --commission-percent ou --commission-flat.')
        gross = numeric.get('commission_flat', numeric['price'] * numeric.get('commission_percent', Decimal(0)) / 100)
        net = gross * (1 - numeric.get('refund_percent', Decimal(0)) / 100) - numeric.get('fees', Decimal(0))
        output = {'currency': values.get('currency', 'BRL'), 'inputs': {name: str(value) for name, value in numeric.items()}, 'gross_commission': str(gross.quantize(Decimal('.01'))), 'net_commission_per_order': str(net.quantize(Decimal('.01'))), 'assumptions': {'refund_percent': str(numeric.get('refund_percent', Decimal(0))), 'fixed_fees_per_order': str(numeric.get('fees', Decimal(0)))}, 'missing_inputs': []}
        if 'conversion_percent' in numeric:
            conversion = numeric['conversion_percent'] / 100
            output['break_even_cpc'] = str((net * conversion).quantize(Decimal('.0001')))
            if 'cpc' in numeric:
                output['estimated_profit_per_100_clicks'] = str((100 * conversion * net - 100 * numeric['cpc']).quantize(Decimal('.01')))
            else:
                output['missing_inputs'].append('cpc')
        else:
            output['missing_inputs'].append('conversion_percent')
        logging.debug('Simulação concluída com %d entradas numéricas.', len(numeric))
        print(json.dumps(output, ensure_ascii=False, indent=2))
    except (ValueError, InvalidOperation, OSError) as error:
        parser.error(str(error))


if __name__ == '__main__':
    main()
