from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('api', '0001_initial')]

    operations = [
        migrations.CreateModel(
            name='AccountDeletionReceipt',
            fields=[
                ('operation_id', models.UUIDField(primary_key=True, serialize=False)),
                ('result', models.JSONField(default=dict)),
            ],
        ),
    ]
