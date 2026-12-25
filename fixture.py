"""Small deterministic inputs for the API, pairing and stock tests only."""
def collection():
    wines = [dict(id=f'v{i}', name=f'Test {i}', appellation=f'AOC {i}',
                  region='bourgogne' if 7 <= i <= 12 else 'loire',
                  year=2020, type='Blanc', grapes='Chenin',
                  tags=['poisson','fruits de mer'] if i==4 else ['poisson'],
                  quantity=3 if 2 <= i <= 7 else 2)
             for i in range(1,41)]
    recipes = [dict(id=f'r{i}', name=f'Plat {i}', ingredients='Filet',
                    steps='Préparer\nCuire', tags=['poisson','fruits de mer'])
               for i in range(1,9)]
    return dict(wines=wines,recipes=recipes)
